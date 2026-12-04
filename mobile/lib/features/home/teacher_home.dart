import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import '../teacher/teacher.dart';

const _mint = Color(0xFF34CCB5);

/// Home v2 for a teacher: the class on now (or the next one) as the hero, with how much of the
/// period is gone and the two things done in a class (attendance, homework); the tools; then the
/// day as a timetable with a dot for each period.
class TeacherHome extends ConsumerWidget {
  const TeacherHome({super.key, required this.me});

  final Me me;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final access = ref.watch(rollCallAccessProvider).value;
    // the class teacher takes their section's roll without the permission; until the server
    // says, the permission decides
    final canMark = access?.canTakeAny ?? me.permissions.contains('attendance:mark');
    final dayValue = ref.watch(myDayProvider);
    final day = dayValue.value;

    return RefreshIndicator(
      onRefresh: () {
        ref.invalidate(rollCallAccessProvider);
        return ref.refresh(myDayProvider.future);
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
        children: [
          if (day != null) FadeSlideIn(child: _NowCard(day: day, access: access)) else _Loading(value: dayValue, onRetry: () => ref.invalidate(myDayProvider)),
          const SizedBox(height: 16),
          // the tools always show, even while the day loads or fails to load
          Row(
            children: [
              _Tool(icon: Icons.calendar_view_week_rounded, label: t.routineShort, onTap: () => context.push('/teacher/week')),
              if (canMark) _Tool(icon: Icons.fact_check_rounded, label: t.takeAttendance, onTap: () => context.push('/teacher/attendance')),
              _Tool(icon: Icons.menu_book_rounded, label: t.homework, onTap: () => context.push('/teacher/homework')),
              _Tool(icon: Icons.edit_note_rounded, label: t.examMarks, onTap: () => context.push('/teacher/marks')),
            ],
          ),
          if (day != null && day.isSchoolDay && day.classes.isNotEmpty) ...[
            SectionHeader(t.yourDay, action: SectionLink(t.weekLink, onTap: () => context.push('/teacher/week'))),
            _Timetable(classes: day.classes),
          ],
        ],
      ),
    );
  }
}

/// "HH:mm" as minutes since midnight.
int _minutes(String hhmm) {
  final parts = hhmm.split(':');
  return int.parse(parts[0]) * 60 + int.parse(parts[1]);
}

int _nowMinutes() {
  final now = TimeOfDay.now();
  return now.hour * 60 + now.minute;
}

/// The day's spinner or its error, in the hero's place.
class _Loading extends StatelessWidget {
  const _Loading({required this.value, required this.onRetry});

  final AsyncValue<TeacherDay> value;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final error = value.error;
    if (error == null) return const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()));
    final message = switch (error) {
      ApiException(isNetwork: true) => t.networkError,
      ApiException e => e.message,
      _ => t.somethingWentWrong,
    };
    return Column(
      children: [
        EmptyState(icon: Icons.cloud_off_rounded, message: message),
        FilledButton.tonal(onPressed: onRetry, child: Text(t.retry)),
      ],
    );
  }
}

/// The hero: the class on now, else the next one; or that the day is done, or a holiday.
class _NowCard extends StatelessWidget {
  const _NowCard({required this.day, required this.access});

  final TeacherDay day;
  final RollCallAccess? access;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final ink = context.school.ink;
    final now = _nowMinutes();
    final mine = day.classes.where((c) => c.held && !c.coveredByOther && c.startTime != null && c.endTime != null).toList();
    final on = mine.where((c) => _minutes(c.startTime!) <= now && now < _minutes(c.endTime!)).firstOrNull;
    final next = mine.where((c) => _minutes(c.startTime!) > now).firstOrNull;
    final item = on ?? next;

    final String kicker;
    final String title;
    if (!day.isSchoolDay) {
      final holiday = context.pick(day.offEn, day.offBn);
      kicker = context.weekdayDay(day.date);
      title = holiday.isEmpty ? t.holiday : holiday;
    } else if (item == null) {
      kicker = context.weekdayDay(day.date);
      title = day.classes.isEmpty ? t.noClassesToday : t.dayDone;
    } else {
      kicker = on != null ? t.onNowPeriod(context.number(item.periodNumber)) : t.nextAt(context.clock(item.startTime!));
      title = context.pick(item.subjectEn, item.subjectBn);
    }

    // the class's own section, if this teacher is its class teacher
    final own = item?.sections.where((s) => access?.classTeacherOf.any((o) => o.id == s.id) ?? false).firstOrNull;
    final rollSection = own ?? ((access?.canMarkAny ?? false) ? item?.sections.firstOrNull : null);

    return Container(
      padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
      decoration: BoxDecoration(color: ink, borderRadius: BorderRadius.circular(20)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (on != null) ...[
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(color: _mint, shape: BoxShape.circle, boxShadow: [BoxShadow(color: _mint.withValues(alpha: 0.25), spreadRadius: 4)]),
                ),
                const SizedBox(width: 10),
              ],
              Expanded(child: Text(kicker, style: const TextStyle(color: _mint, fontSize: 13, fontWeight: FontWeight.w600))),
            ],
          ),
          const SizedBox(height: 6),
          Text(title, style: serif.copyWith(color: Colors.white, fontSize: 30, height: 1.1)),
          if (item != null)
            Text(
              [item.sectionLabel, if (own != null) t.yourOwnClass].join(', '),
              style: TextStyle(color: Colors.white.withValues(alpha: 0.75), fontSize: 14),
            ),
          if (on != null) ...[
            const SizedBox(height: 16),
            _PeriodBar(start: on.startTime!, end: on.endTime!),
          ],
          if (item != null) ...[
            const SizedBox(height: 14),
            Row(
              children: [
                if (rollSection != null) ...[
                  Expanded(
                    child: FilledButton.icon(
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: ink,
                        minimumSize: const Size(0, 46),
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                      ),
                      icon: const Icon(Icons.fact_check_rounded, size: 20),
                      label: Text(t.takeAttendanceButton, maxLines: 1, overflow: TextOverflow.ellipsis),
                      onPressed: () => context.push('/teacher/attendance/${rollSection.id}', extra: rollSection.label),
                    ),
                  ),
                  const SizedBox(width: 8),
                ],
                Expanded(
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.white,
                      backgroundColor: Colors.transparent,
                      side: BorderSide(color: Colors.white.withValues(alpha: 0.3)),
                      minimumSize: const Size(0, 46),
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5),
                    ),
                    icon: const Icon(Icons.menu_book_rounded, size: 20),
                    label: Text(t.giveHomework, maxLines: 1, overflow: TextOverflow.ellipsis),
                    onPressed: () => context.push('/teacher/homework/new'),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// How much of the period has gone, and how long is left.
class _PeriodBar extends StatelessWidget {
  const _PeriodBar({required this.start, required this.end});

  final String start;
  final String end;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final from = _minutes(start);
    final to = _minutes(end);
    final now = _nowMinutes();
    final share = to <= from ? 1.0 : ((now - from) / (to - from)).clamp(0.0, 1.0);
    final left = (to - now).clamp(0, 999);
    final soft = TextStyle(color: Colors.white.withValues(alpha: 0.7), fontSize: 12);

    return Column(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(3),
          child: LinearProgressIndicator(value: share, minHeight: 6, color: _mint, backgroundColor: Colors.white.withValues(alpha: 0.16)),
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            Text(context.clock(start), style: soft),
            Expanded(
              child: Text(t.minutesLeft(context.number(left)),
                  textAlign: TextAlign.center, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600)),
            ),
            Text(context.clock(end), style: soft),
          ],
        ),
      ],
    );
  }
}

class _Tool extends StatelessWidget {
  const _Tool({required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            children: [
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: context.palette.hairline),
                ),
                child: Icon(icon, color: context.school.ink),
              ),
              const SizedBox(height: 6),
              Text(label, textAlign: TextAlign.center, maxLines: 2, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, height: 1.2)),
            ],
          ),
        ),
      ),
    );
  }
}

/// Where a class stands against the clock.
enum _When { done, now, next, later }

/// The day as a timetable: a rail down the side with a dot per period, the one on now lit.
class _Timetable extends StatelessWidget {
  const _Timetable({required this.classes});

  final List<TeacherClass> classes;

  @override
  Widget build(BuildContext context) {
    final now = _nowMinutes();
    final when = <_When>[];
    var nextFound = false;
    for (final c in classes) {
      final (start, end) = (c.startTime, c.endTime);
      if (start == null || end == null) {
        when.add(_When.later);
      } else if (_minutes(end) <= now) {
        when.add(_When.done);
      } else if (_minutes(start) <= now) {
        when.add(_When.now);
      } else if (!nextFound && c.held && !c.coveredByOther) {
        // the first class still to come that this teacher takes
        nextFound = true;
        when.add(_When.next);
      } else {
        when.add(_When.later);
      }
    }

    return Card(
      child: Column(
        children: [
          for (final (i, c) in classes.indexed) ...[
            if (i > 0) const Divider(height: 1),
            _Slot(item: c, when: when[i], first: i == 0, last: i == classes.length - 1),
          ],
        ],
      ),
    );
  }
}

class _Slot extends StatelessWidget {
  const _Slot({required this.item, required this.when, required this.first, required this.last});

  final TeacherClass item;
  final _When when;
  final bool first;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final muted = context.palette.muted;
    final ink = context.school.ink;
    final off = !item.held || item.coveredByOther;
    final on = !off && when == _When.now;
    final quiet = off || when == _When.done;
    final start = item.startTime;
    final end = item.endTime;

    final note = [
      item.sectionLabel,
      if (item.coveredByOther) t.coveredBy(context.pick(item.coveredByEn, item.coveredByBn)),
    ].join(', ');

    final Widget? pill = switch ((off, when)) {
      (true, _) when !item.held => Pill(t.notHeld, color: muted),
      (true, _) => null,
      (_, _When.now) => _Solid(t.classNow, color: ink),
      _ when item.isSubstitute => Pill(t.substituteClass, color: ink),
      (_, _When.next) => Pill(t.classNext, color: context.school.brand),
      (_, _When.done) => Pill(t.classDone, color: muted),
      _ => null,
    };

    return Container(
      color: on ? context.school.wash : null,
      constraints: const BoxConstraints(minHeight: 60),
      padding: const EdgeInsets.only(left: 14, right: 14),
      child: IntrinsicHeight(
        child: Row(
          children: [
            SizedBox(
              width: 50,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(start == null ? context.number(item.periodNumber) : context.clock(start),
                      style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: quiet ? muted : null)),
                  if (end != null) Text(context.clock(end), style: TextStyle(color: muted, fontSize: 12)),
                ],
              ),
            ),
            // the rail and the period's dot
            SizedBox(
              width: 22,
              child: CustomPaint(painter: _Rail(when: when, off: off, first: first, last: last, hairline: context.palette.hairline, ink: ink)),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.pick(item.subjectEn, item.subjectBn),
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            color: quiet ? muted : null,
                            decoration: off ? TextDecoration.lineThrough : null,
                          ),
                    ),
                    Text(note, style: TextStyle(color: muted, fontSize: 12.5)),
                  ],
                ),
              ),
            ),
            if (pill != null) ...[const SizedBox(width: 8), Center(child: pill)],
          ],
        ),
      ),
    );
  }
}

/// A filled pill: "Now".
class _Solid extends StatelessWidget {
  const _Solid(this.label, {required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(99)),
        child: Text(label, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 12.5, height: 1.2)),
      );
}

/// The timetable's rail: a line through the periods, a dot for each. Done: filled grey; now: the
/// logo's mint ringed in teal; to come: hollow.
class _Rail extends CustomPainter {
  const _Rail({required this.when, required this.off, required this.first, required this.last, required this.hairline, required this.ink});

  final _When when;
  final bool off;
  final bool first;
  final bool last;
  final Color hairline;
  final Color ink;

  @override
  void paint(Canvas canvas, Size size) {
    final x = size.width / 2;
    final mid = size.height / 2;
    final line = Paint()
      ..color = hairline
      ..strokeWidth = 2;
    canvas.drawLine(Offset(x, first ? mid : 0), Offset(x, last ? mid : size.height), line);

    const grey = Color(0xFFA9B8B5);
    if (when == _When.now && !off) {
      canvas.drawCircle(Offset(x, mid), 9, Paint()..color = _mint.withValues(alpha: 0.3));
      canvas.drawCircle(Offset(x, mid), 6, Paint()..color = _mint);
      canvas.drawCircle(Offset(x, mid), 6, Paint()
        ..color = ink
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2);
    } else if (when == _When.done || off) {
      canvas.drawCircle(Offset(x, mid), 6, Paint()..color = grey);
    } else {
      canvas.drawCircle(Offset(x, mid), 6, Paint()..color = Colors.white);
      canvas.drawCircle(Offset(x, mid), 6, Paint()
        ..color = grey
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2);
    }
  }

  @override
  bool shouldRepaint(covariant _Rail old) => old.when != when || old.off != off || old.ink != ink;
}
