using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xrm.Sdk;
using Microsoft.Xrm.Sdk.Query;

namespace DynamicsFitGap.Plugins
{
    public class ScheduleRecalculationPlugin : IPlugin
    {
        private const string ProjectEntity = "atos_projeto";
        private const string RequirementEntity = "atos_requisito";
        private const string EstimateEntity = "atos_estimativadeatividade";
        private const string ProfileEntity = "atos_perfilprofissional";
        private const string HolidayEntity = "atos_feriado";
        private const string ScheduleEntity = "atos_itemdecronograma";

        private static readonly Dictionary<string, int> ActivityChoices =
            new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
            {
                { "análise", 685300000 },
                { "analise", 685300000 },
                { "desenvolvimento", 685300001 },
                { "funcional", 685300002 },
                { "testes", 685300003 },
                { "instalação", 685300004 },
                { "instalacao", 685300004 }
            };

        public void Execute(IServiceProvider serviceProvider)
        {
            if (serviceProvider == null)
                return;

            var context = (IPluginExecutionContext)serviceProvider.GetService(typeof(IPluginExecutionContext));
            if (context == null || context.Depth > 2)
                return;

            var entityName = (context.PrimaryEntityName ?? "").ToLowerInvariant();
            if (entityName == ScheduleEntity)
                return;

            var tracing = (ITracingService)serviceProvider.GetService(typeof(ITracingService));
            var factory = (IOrganizationServiceFactory)serviceProvider.GetService(typeof(IOrganizationServiceFactory));
            var service = factory.CreateOrganizationService(context.UserId);

            try
            {
                var projectIds = ResolveAffectedProjects(context, service, entityName);
                foreach (var projectId in projectIds)
                {
                    if (projectId != Guid.Empty)
                        RebuildScheduleForProject(service, projectId, tracing);
                }
            }
            catch (Exception ex)
            {
                tracing?.Trace("ScheduleRecalculationPlugin error: {0}", ex.ToString());
                throw new InvalidPluginExecutionException("Erro ao recalcular cronograma no servidor: " + ex.Message, ex);
            }
        }

        private static HashSet<Guid> ResolveAffectedProjects(
            IPluginExecutionContext context,
            IOrganizationService service,
            string entityName)
        {
            var result = new HashSet<Guid>();
            Entity target = context.InputParameters.Contains("Target")
                ? context.InputParameters["Target"] as Entity
                : null;
            Entity preImage = context.PreEntityImages != null && context.PreEntityImages.Contains("PreImage")
                ? context.PreEntityImages["PreImage"]
                : null;
            var primaryId = context.PrimaryEntityId;

            if (entityName == ProjectEntity)
            {
                if (!string.Equals(context.MessageName, "Delete", StringComparison.OrdinalIgnoreCase) &&
                    primaryId != Guid.Empty)
                {
                    result.Add(primaryId);
                }
                return result;
            }

            if (entityName == RequirementEntity)
            {
                AddProjectFromRequirement(result, target);
                AddProjectFromRequirement(result, preImage);
                if (result.Count == 0 && primaryId != Guid.Empty &&
                    !string.Equals(context.MessageName, "Delete", StringComparison.OrdinalIgnoreCase))
                {
                    var req = RetrieveSafe(service, RequirementEntity, primaryId, "atos_projeto");
                    AddProjectFromRequirement(result, req);
                }
                return result;
            }

            if (entityName == EstimateEntity)
            {
                var reqIds = new HashSet<Guid>();
                AddLookupId(reqIds, target, "atos_requisito");
                AddLookupId(reqIds, preImage, "atos_requisito");
                if (reqIds.Count == 0 && primaryId != Guid.Empty &&
                    !string.Equals(context.MessageName, "Delete", StringComparison.OrdinalIgnoreCase))
                {
                    var est = RetrieveSafe(service, EstimateEntity, primaryId, "atos_requisito");
                    AddLookupId(reqIds, est, "atos_requisito");
                }
                foreach (var reqId in reqIds)
                {
                    var req = RetrieveSafe(service, RequirementEntity, reqId, "atos_projeto");
                    AddProjectFromRequirement(result, req);
                }
                return result;
            }

            if (entityName == ProfileEntity && primaryId != Guid.Empty)
            {
                var fetch = $@"<fetch distinct='true'>
                    <entity name='{EstimateEntity}'>
                      <filter><condition attribute='atos_perfilprofissional' operator='eq' value='{primaryId}'/></filter>
                      <link-entity name='{RequirementEntity}' from='atos_requisitoid' to='atos_requisito' alias='rq'>
                        <attribute name='atos_projeto'/>
                      </link-entity>
                    </entity>
                  </fetch>";
                foreach (var row in service.RetrieveMultiple(new FetchExpression(fetch)).Entities)
                {
                    if (row.GetAttributeValue<AliasedValue>("rq.atos_projeto")?.Value is EntityReference projRef)
                        result.Add(projRef.Id);
                }
                return result;
            }

            if (entityName == HolidayEntity)
            {
                AddLookupId(result, target, "atos_projeto");
                AddLookupId(result, preImage, "atos_projeto");
                if (result.Count == 0 && primaryId != Guid.Empty &&
                    !string.Equals(context.MessageName, "Delete", StringComparison.OrdinalIgnoreCase))
                {
                    var hol = RetrieveSafe(service, HolidayEntity, primaryId, "atos_projeto");
                    AddLookupId(result, hol, "atos_projeto");
                }
                if (result.Count == 0)
                {
                    // Global holiday: recalculate active projects
                    var activeProjects = service.RetrieveMultiple(new QueryExpression(ProjectEntity)
                    {
                        ColumnSet = new ColumnSet("atos_projetoid"),
                        Criteria = new FilterExpression
                        {
                            Conditions = { new ConditionExpression("statecode", ConditionOperator.Equal, 0) }
                        },
                        TopCount = 200
                    });
                    foreach (var proj in activeProjects.Entities)
                        result.Add(proj.Id);
                }
                return result;
            }

            return result;
        }

        private static void RebuildScheduleForProject(
            IOrganizationService service,
            Guid projectId,
            ITracingService tracing)
        {
            var project = RetrieveSafe(service, ProjectEntity, projectId, "atos_datadeinicio", "statecode");
            if (project == null)
                return;
            if (project.GetAttributeValue<OptionSetValue>("statecode")?.Value == 1)
                return;

            var rawStart = project.GetAttributeValue<DateTime?>("atos_datadeinicio");
            var startDate = rawStart.HasValue
                ? new DateTime(rawStart.Value.Year, rawStart.Value.Month, rawStart.Value.Day, 9, 0, 0)
                : new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, DateTime.UtcNow.Day, 9, 0, 0);

            var holidays = LoadHolidays(service, projectId);
            var tasks = LoadProjectTasks(service, projectId);
            var scheduled = ScheduleEngine.CalculateSchedule(startDate, tasks, holidays);
            SyncScheduleItems(service, projectId, scheduled, tracing);
        }

        private static HashSet<DateTime> LoadHolidays(IOrganizationService service, Guid projectId)
        {
            var dates = new HashSet<DateTime>();
            try
            {
                var query = new QueryExpression(HolidayEntity)
                {
                    ColumnSet = new ColumnSet("atos_data", "atos_projeto"),
                    Criteria = new FilterExpression(LogicalOperator.And)
                };
                query.Criteria.AddCondition("statecode", ConditionOperator.Equal, 0);
                var scopeFilter = new FilterExpression(LogicalOperator.Or);
                scopeFilter.AddCondition("atos_projeto", ConditionOperator.Null);
                scopeFilter.AddCondition("atos_projeto", ConditionOperator.Equal, projectId);
                query.Criteria.AddFilter(scopeFilter);

                foreach (var row in service.RetrieveMultiple(query).Entities)
                {
                    var d = row.GetAttributeValue<DateTime?>("atos_data");
                    if (d.HasValue)
                        dates.Add(d.Value.Date);
                }
            }
            catch
            {
                // Ignore if holiday table is empty or unavailable
            }
            return dates;
        }

        private static List<PluginTaskInput> LoadProjectTasks(IOrganizationService service, Guid projectId)
        {
            var fetch = $@"<fetch count='5000'>
                <entity name='{EstimateEntity}'>
                  <attribute name='atos_estimativadeatividadeid'/>
                  <attribute name='atos_nomedaatividade'/>
                  <attribute name='atos_tipodeatividade'/>
                  <attribute name='atos_esforcootimistah'/>
                  <attribute name='atos_esforcoprovavelh'/>
                  <attribute name='atos_esforcopessimistah'/>
                  <attribute name='atos_horasajustadas'/>
                  <attribute name='atos_ordem'/>
                  <attribute name='atos_requisito'/>
                  <attribute name='atos_perfilprofissional'/>
                  <filter><condition attribute='statecode' operator='eq' value='0'/></filter>
                  <link-entity name='{RequirementEntity}' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>
                    <attribute name='atos_requisitoid'/>
                    <attribute name='atos_codigorq'/>
                    <attribute name='atos_ordem'/>
                    <filter type='and'>
                      <condition attribute='statecode' operator='eq' value='0'/>
                      <condition attribute='atos_projeto' operator='eq' value='{projectId}'/>
                    </filter>
                  </link-entity>
                  <link-entity name='{ProfileEntity}' from='atos_perfilprofissionalid' to='atos_perfilprofissional' alias='pf' link-type='outer'>
                    <attribute name='atos_capacidadeparalela'/>
                    <attribute name='atos_horasprodutivaspordia'/>
                  </link-entity>
                </entity>
              </fetch>";

            var rows = service.RetrieveMultiple(new FetchExpression(fetch)).Entities;
            var list = new List<PluginTaskInput>();
            foreach (var row in rows)
            {
                var adjusted = row.GetAttributeValue<decimal?>("atos_horasajustadas");
                var opt = row.GetAttributeValue<decimal?>("atos_esforcootimistah");
                var prob = row.GetAttributeValue<decimal?>("atos_esforcoprovavelh") ?? 0m;
                var pess = row.GetAttributeValue<decimal?>("atos_esforcopessimistah");

                decimal hours;
                if (adjusted.HasValue)
                    hours = adjusted.Value;
                else if (opt.HasValue && pess.HasValue)
                    hours = (opt.Value + pess.Value) / 2m;
                else
                    hours = prob;

                if (hours <= 0)
                    continue;

                var rawTypeAttr = row.Contains("atos_tipodeatividade") ? row["atos_tipodeatividade"] : null;
                var typeOpt = rawTypeAttr as OptionSetValue;
                var typeText = rawTypeAttr as string;
                var typeFormatted = row.FormattedValues.ContainsKey("atos_tipodeatividade")
                    ? row.FormattedValues["atos_tipodeatividade"]
                    : (typeText ?? "");
                var actName = row.GetAttributeValue<string>("atos_nomedaatividade");
                if (string.IsNullOrWhiteSpace(actName))
                    actName = !string.IsNullOrWhiteSpace(typeFormatted) ? typeFormatted : "Atividade";

                int? choiceVal = typeOpt?.Value;
                if (!choiceVal.HasValue && ActivityChoices.TryGetValue(actName.Trim(), out var mappedChoice))
                    choiceVal = mappedChoice;

                var profileRef = row.GetAttributeValue<EntityReference>("atos_perfilprofissional");
                var reqRef = row.GetAttributeValue<EntityReference>("atos_requisito");
                var reqCode = row.GetAttributeValue<AliasedValue>("rq.atos_codigorq")?.Value as string ?? "";
                var reqOrder = ConvertToInt(row.GetAttributeValue<AliasedValue>("rq.atos_ordem")?.Value, 0);
                var capacity = ConvertToInt(row.GetAttributeValue<AliasedValue>("pf.atos_capacidadeparalela")?.Value, 1);
                var dailyHours = ConvertToDecimal(row.GetAttributeValue<AliasedValue>("pf.atos_horasprodutivaspordia")?.Value, 8m);

                list.Add(new PluginTaskInput
                {
                    EstimateId = row.Id,
                    RequirementId = reqRef?.Id ?? Guid.Empty,
                    RequirementCode = reqCode,
                    RequirementOrder = reqOrder,
                    ActivityName = actName,
                    ActivityChoiceValue = choiceVal,
                    ActivityOrder = row.GetAttributeValue<int?>("atos_ordem") ?? 0,
                    ResourceKey = profileRef != null ? profileRef.Id.ToString("N") : ("unassigned|" + row.Id.ToString("N")),
                    Capacity = capacity >= 1 && capacity <= 1000 ? capacity : 1,
                    DailyHours = dailyHours > 0m && dailyHours <= 12m ? dailyHours : 8m,
                    Hours = hours
                });
            }
            return list;
        }

        private static void SyncScheduleItems(
            IOrganizationService service,
            Guid projectId,
            IList<PluginScheduledItem> scheduled,
            ITracingService tracing)
        {
            var existingFetch = $@"<fetch count='5000'>
                <entity name='{ScheduleEntity}'>
                  <attribute name='atos_itemdecronogramaid'/>
                  <attribute name='atos_identificadordalinha'/>
                  <link-entity name='{EstimateEntity}' from='atos_estimativadeatividadeid' to='atos_estimativadeatividade' alias='est' link-type='inner'>
                    <link-entity name='{RequirementEntity}' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>
                      <filter><condition attribute='atos_projeto' operator='eq' value='{projectId}'/></filter>
                    </link-entity>
                  </link-entity>
                </entity>
              </fetch>";

            var existingRows = service.RetrieveMultiple(new FetchExpression(existingFetch)).Entities;
            var byLine = new Dictionary<string, Entity>(StringComparer.OrdinalIgnoreCase);
            var duplicates = new List<Guid>();

            foreach (var row in existingRows)
            {
                var lineId = row.GetAttributeValue<string>("atos_identificadordalinha") ?? "";
                if (!lineId.StartsWith("FITGAP|", StringComparison.OrdinalIgnoreCase))
                    continue;
                if (byLine.ContainsKey(lineId))
                    duplicates.Add(row.Id);
                else
                    byLine[lineId] = row;
            }

            foreach (var item in scheduled)
            {
                var lineId = "FITGAP|" + item.Task.EstimateId.ToString("D").ToLowerInvariant();
                var payload = new Entity(ScheduleEntity);
                payload["atos_identificadordalinha"] = lineId;
                payload["atos_esforcohoras"] = item.Task.Hours;
                payload["atos_datadeinicio"] = item.StartAt;
                payload["atos_datadetermino"] = item.FinishAt;
                payload["atos_grupodeparalelismo"] = item.ParallelGroup;
                payload["atos_ordem"] = item.Task.ActivityOrder;
                payload["atos_estimativadeatividade"] = new EntityReference(EstimateEntity, item.Task.EstimateId);
                if (item.Task.ActivityChoiceValue.HasValue)
                    payload["atos_tipodeatividade"] = new OptionSetValue(item.Task.ActivityChoiceValue.Value);

                if (byLine.TryGetValue(lineId, out var existing))
                {
                    payload.Id = existing.Id;
                    service.Update(payload);
                    byLine.Remove(lineId);
                }
                else
                {
                    service.Create(payload);
                }
            }

            foreach (var stale in byLine.Values)
                service.Delete(ScheduleEntity, stale.Id);
            foreach (var dupId in duplicates)
                service.Delete(ScheduleEntity, dupId);

            tracing?.Trace("ScheduleRecalculationPlugin synced {0} rows for project {1}", scheduled.Count, projectId);
        }

        private static Entity RetrieveSafe(IOrganizationService service, string entityName, Guid id, params string[] cols)
        {
            try
            {
                return service.Retrieve(entityName, id, new ColumnSet(cols));
            }
            catch
            {
                return null;
            }
        }

        private static void AddProjectFromRequirement(HashSet<Guid> targetSet, Entity entity) =>
            AddLookupId(targetSet, entity, "atos_projeto");

        private static void AddLookupId(HashSet<Guid> targetSet, Entity entity, string attributeName)
        {
            if (entity != null && entity.Contains(attributeName) &&
                entity[attributeName] is EntityReference er && er.Id != Guid.Empty)
            {
                targetSet.Add(er.Id);
            }
        }

        private static int ConvertToInt(object value, int fallback)
        {
            if (value == null) return fallback;
            try { return Convert.ToInt32(value); }
            catch { return fallback; }
        }

        private static decimal ConvertToDecimal(object value, decimal fallback)
        {
            if (value == null) return fallback;
            try { return Convert.ToDecimal(value); }
            catch { return fallback; }
        }
    }
}
