import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/ui.dart';
import 'family.dart';

/// A child's attendance as a month calendar: each day in its status's colour, holidays and
/// the weekly off day greyed out. Tap a day for its details.
class AttendanceScreen extends ConsumerStatefulWidget {
  const AttendanceScreen({super.key, required this.childId});

  final String childId;

  @override
  ConsumerState<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends ConsumerState<AttendanceScreen> {
  final DateTime _thisMonth = DateTime(DateTime.now().year, DateTime.now().month);
  late DateTime _month = _thisMonth;
  String? _selected;

  String get _monthKey => '${_month.year}-${_month.month.toString().padLeft(2, '0')}';

  void _moveMonth(int by) => setState(() {
        _month = DateTime(_month.year, _month.month + by);
        _selected = null;
      });

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final key = (widget.childId, _monthKey);
    final child = ref.watch(familyHomeProvider).value?.child(widget.childId);

    return Scaffold(
      appBar: AppBar(title: PageTitle(t.attendance, subtitle: child == null ? null : context.pick(child.nameEn, child.nameBn))),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(attendanceMonthProvider(key).future),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Row(
              children: [
                SoftIconButton(icon: Icons.chevron_left_rounded, tooltip: MaterialLocalizations.of(context).previousMonthTooltip, onPressed: () => _moveMonth(-1)),
                Expanded(
                  child: Text(
                    context.monthYear(_month),
                    textAlign: TextAlign.center,
                    style: serif.copyWith(fontSize: 19, color: Theme.of(context).colorScheme.onSurface),
                  ),
                ),
                // nothing to see after this month
                SoftIconButton(
                  icon: Icons.chevron_right_rounded,
                  tooltip: MaterialLocalizations.of(context).nextMonthTooltip,
                  onPressed: _month.isBefore(_thisMonth) ? () => _moveMonth(1) : null,
                ),
              ],
            ),
            const SizedBox(height: 12),
            AsyncBody(
              value: ref.watch(attendanceMonthProvider(key)),
              onRetry: () => ref.invalidate(attendanceMonthProvider(key)),
              builder: (month) => Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // the month in figures, then the calendar
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
                      child: StatRow(
                        center: true,
                        stats: [
                          for (final s in [AttendanceStatus.present, AttendanceStatus.absent, AttendanceStatus.late])
                            (value: context.number(month.counts[s] ?? 0), label: s.label(t), color: s.color),
                          if (month.percentage != null)
                            (value: '${context.number(month.percentage!)}%', label: t.attendance, color: Theme.of(context).colorScheme.primary),
                        ],
                      ),
                    ),
                  ),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(10, 14, 10, 12),
                      child: Column(
                        children: [
                          _MonthGrid(
                            month: _month,
                            days: month.days,
                            selected: _selected,
                            onTap: (date) => setState(() => _selected = date),
                          ),
                          const Divider(height: 24),
                          const _Legend(),
                        ],
                      ),
                    ),
                  ),
                  if (_selected != null) _DayDetail(day: month.days.firstWhere((d) => d.date == _selected)),
                  _MonthHolidays(days: month.days),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MonthGrid extends StatelessWidget {
  const _MonthGrid({required this.month, required this.days, required this.selected, required this.onTap});

  final DateTime month;
  final List<AttendanceDay> days;
  final String? selected;
  final void Function(String date) onTap;

  @override
  Widget build(BuildContext context) {
    final material = MaterialLocalizations.of(context);
    final firstWeekday = material.firstDayOfWeekIndex; // 0 = Sunday
    // DateTime.weekday: Monday 1 .. Sunday 7 -> 0 = Sunday
    final leading = (DateTime(month.year, month.month).weekday % 7 - firstWeekday + 7) % 7;
    final today = DateTime.now();
    final todayKey =
        '${today.year}-${today.month.toString().padLeft(2, '0')}-${today.day.toString().padLeft(2, '0')}';

    return Column(
      children: [
        Row(
          children: [
            for (var i = 0; i < 7; i++)
              Expanded(
                child: Center(
                  child: Text(
                    material.narrowWeekdays[(firstWeekday + i) % 7],
                    style: Theme.of(context).textTheme.labelMedium,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 4),
        GridView.count(
          crossAxisCount: 7,
          childAspectRatio: 1.05,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          children: [
            for (var i = 0; i < leading; i++) const SizedBox.shrink(),
            for (final day in days)
              _DayCell(
                day: day,
                isToday: day.date == todayKey,
                isSelected: day.date == selected,
                onTap: () => onTap(day.date),
              ),
          ],
        ),
      ],
    );
  }
}

/// A day: present in soft green, absent in solid red, late in soft amber with its edge, leave
/// in soft blue; days off in grey. Today is ringed in the school's colour.
class _DayCell extends StatelessWidget {
  const _DayCell({required this.day, required this.isToday, required this.isSelected, required this.onTap});

  final AttendanceDay day;
  final bool isToday;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final status = day.status;
    final (Color? fill, Color text, Color? edge) = switch (status) {
      AttendanceStatus.absent => (status!.color, Colors.white, null),
      AttendanceStatus.late => (status!.color.withValues(alpha: 0.14), status.color, status.color.withValues(alpha: 0.7)),
      final s? => (s.color.withValues(alpha: 0.13), s.color, null),
      null => (null, day.isOff ? context.palette.muted.withValues(alpha: 0.7) : scheme.onSurface, null),
    };
    final ring = isSelected ? scheme.onSurface : (isToday ? scheme.primary : edge);

    return Padding(
      padding: const EdgeInsets.all(3),
      child: Material(
        color: fill ?? Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
          side: ring == null ? BorderSide.none : BorderSide(color: ring, width: isSelected || isToday ? 2 : 1.5),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(8),
          onTap: onTap,
          child: Center(
            child: Text(
              context.number(DateTime.parse(day.date).day),
              style: TextStyle(color: text, fontWeight: status != null ? FontWeight.w700 : FontWeight.w500, fontSize: 14),
            ),
          ),
        ),
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend();

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    Widget key(Color fill, String label, {Color? edge}) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 12,
              height: 12,
              decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(3), border: edge == null ? null : Border.all(color: edge, width: 1.5)),
            ),
            const SizedBox(width: 6),
            Text(label, style: Theme.of(context).textTheme.bodySmall),
          ],
        );
    return Wrap(
      spacing: 14,
      runSpacing: 8,
      alignment: WrapAlignment.center,
      children: [
        key(AttendanceStatus.present.color.withValues(alpha: 0.13), t.present, edge: AttendanceStatus.present.color),
        key(AttendanceStatus.absent.color, t.absent),
        key(AttendanceStatus.late.color.withValues(alpha: 0.14), t.late, edge: AttendanceStatus.late.color),
        key(AttendanceStatus.leave.color.withValues(alpha: 0.13), t.leave, edge: AttendanceStatus.leave.color),
        key(context.palette.field, t.holiday),
      ],
    );
  }
}

/// The month's named holidays (not the weekly off day), a run of days as one line.
class _MonthHolidays extends StatelessWidget {
  const _MonthHolidays({required this.days});

  final List<AttendanceDay> days;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final runs = <({String name, String from, String to})>[];
    for (final d in days) {
      if (!d.isOff || d.offReason == 'WEEKLY_HOLIDAY') continue;
      final name = context.pick(d.offNameEn, d.offNameBn);
      final label = name.isEmpty ? t.holiday : name;
      final last = runs.lastOrNull;
      // the next day of the same holiday extends it
      if (last != null &&
          last.name == label &&
          DateTime.parse(d.date).difference(DateTime.parse(last.to)).inDays == 1) {
        runs[runs.length - 1] = (name: label, from: last.from, to: d.date);
      } else {
        runs.add((name: label, from: d.date, to: d.date));
      }
    }
    if (runs.isEmpty) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Card(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: Text(t.holidaysThisMonth, style: Theme.of(context).textTheme.titleSmall),
            ),
            for (final r in runs)
              ListTile(
                dense: true,
                leading: const Icon(Icons.event_busy_outlined),
                title: Text(r.name),
                trailing: Text(r.from == r.to ? context.day(r.from) : '${context.day(r.from)} – ${context.day(r.to)}'),
              ),
          ],
        ),
      ),
    );
  }
}

/// What the tapped day was: its status and check-in time, or the holiday.
class _DayDetail extends StatelessWidget {
  const _DayDetail({required this.day});

  final AttendanceDay day;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final status = day.status;
    final checkIn = day.checkInAt;
    final note = day.note;

    final String text;
    if (status != null) {
      text = checkIn != null ? t.checkedInAt(context.time(checkIn)) : '';
    } else if (day.isOff) {
      final name = context.pick(day.offNameEn, day.offNameBn);
      text = day.offReason == 'WEEKLY_HOLIDAY' ? t.weeklyHoliday : (name.isEmpty ? t.holiday : name);
    } else {
      text = t.noRollCall;
    }

    return Card(
      child: ListTile(
        title: Text(context.weekdayDay(day.date)),
        subtitle: Text([text, ?note].where((s) => s.isNotEmpty).join('\n')),
        trailing: status == null ? null : StatusChip(status: status),
      ),
    );
  }
}
