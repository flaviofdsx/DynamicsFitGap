using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Globalization;
using System.Windows.Forms;

namespace DynamicsFitGap;

public sealed class GanttChartView : ScrollableControl
{
    private const int LabelWidth = 315;
    private const int HeaderHeight = 38;
    private const int RowHeight = 30;
    private const int DayWidth = 38;
    private static readonly Color[] BarColors =
    [
        Color.FromArgb(90, 23, 154),
        Color.FromArgb(127, 53, 253),
        Color.FromArgb(109, 36, 224),
        Color.FromArgb(63, 16, 112),
        Color.FromArgb(37, 8, 74),
        Color.FromArgb(152, 96, 253)
    ];

    private readonly CultureInfo _culture = CultureInfo.GetCultureInfo("pt-BR");
    private ProjectSchedule? _schedule;
    private DateTime _firstDate;
    private int _dayCount;

    public GanttChartView()
    {
        AutoScroll = true;
        BackColor = Color.White;
        DoubleBuffered = true;
        ResizeRedraw = true;
    }

    public void SetSchedule(ProjectSchedule schedule)
    {
        _schedule = schedule;
        if (schedule.Activities.Count == 0)
        {
            _dayCount = 0;
            AutoScrollMinSize = Size.Empty;
        }
        else
        {
            _firstDate = schedule.Activities.Min(x => x.StartAt).Date;
            var lastDate = schedule.Activities.Max(x => x.FinishAt).Date;
            _dayCount = Math.Max(1, (lastDate - _firstDate).Days + 1);
            AutoScrollMinSize = new Size(
                LabelWidth + _dayCount * DayWidth + 20,
                HeaderHeight + schedule.Activities.Count * RowHeight + 12);
        }
        Invalidate();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        if (_schedule is null || _schedule.Activities.Count == 0)
        {
            TextRenderer.DrawText(
                e.Graphics,
                "Nenhuma atividade com esforço previsto para exibir.",
                Font,
                ClientRectangle,
                Color.FromArgb(105, 98, 116),
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
            return;
        }

        var state = e.Graphics.Save();
        e.Graphics.TranslateTransform(AutoScrollPosition.X, AutoScrollPosition.Y);
        DrawTimeline(e.Graphics);
        e.Graphics.Restore(state);
    }

    private void DrawTimeline(Graphics graphics)
    {
        DrawScheduleTimeline(graphics, _schedule!, _firstDate, _dayCount, DayWidth, Font, _culture);
    }

    public static (byte[] PngBytes, int Width, int Height) RenderToPng(ProjectSchedule schedule)
    {
        if (schedule is null || schedule.Activities.Count == 0)
            return ([], 0, 0);

        var firstDate = schedule.Activities.Min(x => x.StartAt).Date;
        var lastDate = schedule.Activities.Max(x => x.FinishAt).Date;
        var dayCount = Math.Max(1, (lastDate - firstDate).Days + 1);
        var dayWidth = dayCount > 60 ? Math.Max(16, 2280 / dayCount) : DayWidth;
        var width = LabelWidth + dayCount * dayWidth + 2;
        var height = HeaderHeight + schedule.Activities.Count * RowHeight + 2;

        using var bitmap = new Bitmap(width, height);
        using (var graphics = Graphics.FromImage(bitmap))
        {
            graphics.Clear(Color.White);
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            graphics.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            using var baseFont = new Font("Segoe UI", 9F);
            DrawScheduleTimeline(
                graphics,
                schedule,
                firstDate,
                dayCount,
                dayWidth,
                baseFont,
                CultureInfo.GetCultureInfo("pt-BR"));
        }

        using var ms = new MemoryStream();
        bitmap.Save(ms, ImageFormat.Png);
        return (ms.ToArray(), width, height);
    }

    private static void DrawScheduleTimeline(
        Graphics graphics,
        ProjectSchedule schedule,
        DateTime firstDate,
        int dayCount,
        int dayWidth,
        Font baseFont,
        CultureInfo culture)
    {
        var contentWidth = LabelWidth + dayCount * dayWidth;
        using var headerBrush = new SolidBrush(Color.FromArgb(244, 241, 250));
        using var weekendBrush = new SolidBrush(Color.FromArgb(251, 250, 253));
        using var holidayBrush = new SolidBrush(Color.FromArgb(254, 243, 199));
        using var holidayTextBrush = new SolidBrush(Color.FromArgb(180, 83, 9));
        using var gridPen = new Pen(Color.FromArgb(230, 223, 239));
        using var labelBrush = new SolidBrush(Color.FromArgb(22, 18, 31));
        using var mutedBrush = new SolidBrush(Color.FromArgb(105, 98, 116));
        using var headerFont = new Font(baseFont.FontFamily, 8F, FontStyle.Bold);
        using var dayFont = new Font(baseFont.FontFamily, 7.5F);
        using var labelFont = new Font(baseFont.FontFamily, 8.5F);
        using var dayFormat = new StringFormat
        {
            Alignment = StringAlignment.Center,
            LineAlignment = StringAlignment.Center
        };
        using var labelFormat = new StringFormat
        {
            Trimming = StringTrimming.EllipsisCharacter,
            FormatFlags = StringFormatFlags.NoWrap,
            LineAlignment = StringAlignment.Center
        };

        graphics.FillRectangle(headerBrush, 0, 0, contentWidth, HeaderHeight);
        graphics.DrawString("Requisito / atividade / perfil", headerFont, labelBrush,
            new RectangleF(8, 0, LabelWidth - 16, HeaderHeight), labelFormat);

        var labelStep = dayWidth < 26 ? Math.Max(1, (int)Math.Ceiling(28.0 / dayWidth)) : 1;
        for (var dayIndex = 0; dayIndex < dayCount; dayIndex++)
        {
            var date = firstDate.AddDays(dayIndex);
            var x = LabelWidth + dayIndex * dayWidth;
            var isHoliday = schedule.Holidays is not null && schedule.Holidays.Contains(date.Date);
            if (isHoliday)
            {
                graphics.FillRectangle(holidayBrush, x, HeaderHeight, dayWidth,
                    schedule.Activities.Count * RowHeight);
            }
            else if (date.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday)
            {
                graphics.FillRectangle(weekendBrush, x, HeaderHeight, dayWidth,
                    schedule.Activities.Count * RowHeight);
            }

            if (dayIndex % labelStep == 0)
            {
                graphics.DrawString(date.ToString("dd/MM", culture), dayFont, isHoliday ? holidayTextBrush : mutedBrush,
                    new RectangleF(x, 0, dayWidth * labelStep, HeaderHeight), dayFormat);
            }
            graphics.DrawLine(gridPen, x, 0, x, HeaderHeight + schedule.Activities.Count * RowHeight);
        }

        graphics.DrawLine(gridPen, LabelWidth, 0, LabelWidth, HeaderHeight + schedule.Activities.Count * RowHeight);
        graphics.DrawLine(gridPen, contentWidth, 0, contentWidth, HeaderHeight + schedule.Activities.Count * RowHeight);
        graphics.DrawLine(gridPen, 0, HeaderHeight, contentWidth, HeaderHeight);

        for (var rowIndex = 0; rowIndex < schedule.Activities.Count; rowIndex++)
        {
            var activity = schedule.Activities[rowIndex];
            var y = HeaderHeight + rowIndex * RowHeight;
            var text = $"{activity.RequirementCode} | {activity.ActivityName} | {activity.ProfessionalProfile}";
            graphics.DrawString(text, labelFont, labelBrush,
                new RectangleF(8, y, LabelWidth - 16, RowHeight), labelFormat);

            var workHoursPerDay = (double)schedule.WorkHoursPerDay;
            var startOffset = TimelineOffset(activity.StartAt, firstDate, workHoursPerDay);
            var finishOffset = TimelineOffset(activity.FinishAt, firstDate, workHoursPerDay);
            var barX = LabelWidth + (float)(startOffset * dayWidth) + 2;
            var barRight = LabelWidth + (float)(finishOffset * dayWidth) - 2;
            var barWidth = Math.Max(5, barRight - barX);
            var bar = new RectangleF(barX, y + 7, barWidth, RowHeight - 14);
            using (var brush = new SolidBrush(BarColors[rowIndex % BarColors.Length]))
                FillRoundedRectangle(graphics, brush, bar, 4);

            if (bar.Width > 64)
            {
                var hours = $"{activity.Hours.ToString("N1", culture)} h";
                using var barTextBrush = new SolidBrush(Color.White);
                graphics.DrawString(hours, dayFont, barTextBrush,
                    new RectangleF(bar.X + 4, bar.Y, bar.Width - 8, bar.Height),
                    new StringFormat
                    {
                        Trimming = StringTrimming.EllipsisCharacter,
                        FormatFlags = StringFormatFlags.NoWrap,
                        LineAlignment = StringAlignment.Center
                    });
            }

            graphics.DrawLine(gridPen, 0, y + RowHeight, contentWidth, y + RowHeight);
        }
    }

    private static void FillRoundedRectangle(Graphics graphics, Brush brush, RectangleF rectangle, float radius)
    {
        using var path = new GraphicsPath();
        var diameter = Math.Min(radius, Math.Min(rectangle.Width, rectangle.Height) / 2) * 2;
        path.AddArc(rectangle.X, rectangle.Y, diameter, diameter, 180, 90);
        path.AddArc(rectangle.Right - diameter, rectangle.Y, diameter, diameter, 270, 90);
        path.AddArc(rectangle.Right - diameter, rectangle.Bottom - diameter, diameter, diameter, 0, 90);
        path.AddArc(rectangle.X, rectangle.Bottom - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        graphics.FillPath(brush, path);
    }

    private static double TimelineOffset(DateTime dateTime, DateTime firstDate, double workHoursPerDay) =>
        (dateTime.Date - firstDate).Days +
        Math.Clamp((dateTime.TimeOfDay - TimeSpan.FromHours(9)).TotalHours / workHoursPerDay, 0, 1);
}
