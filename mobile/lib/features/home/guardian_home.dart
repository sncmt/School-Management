import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import '../guardian/family.dart';
import 'home_screen.dart';

/// Home v2 for a guardian: the children to pick from, the picked child as an exercise book's
/// cover label (name, class, section, roll, today's stamp, the month at a glance), then what is
/// coming up for them: homework due, fees, admit cards, holidays.
class GuardianHome extends ConsumerStatefulWidget {
  const GuardianHome({super.key, required this.me});

  final Me me;

  @override
  ConsumerState<GuardianHome> createState() => _GuardianHomeState();
}

class _GuardianHomeState extends ConsumerState<GuardianHome> {
  String? _childId;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);

    return RefreshIndicator(
      onRefresh: () => ref.refresh(familyHomeProvider.future),
      child: AsyncBody(
        value: ref.watch(familyHomeProvider),
        onRetry: () => ref.invalidate(familyHomeProvider),
        builder: (home) {
          if (home.children.isEmpty) {
            return ListView(children: [EmptyState(icon: Icons.family_restroom_rounded, message: t.noChildren)]);
          }
          final child = home.child(_childId ?? '') ?? home.children.first;
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
            children: [
              if (home.children.length > 1)
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 4, 0, 4),
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final c in home.children)
                          Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoicePill(
                              label: _firstName(context.pick(c.nameEn, c.nameBn)),
                              leading: _initials(context.pick(c.nameEn, c.nameBn)),
                              selected: c.id == child.id,
                              onTap: () => setState(() => _childId = c.id),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              const SizedBox(height: 10),
              FadeSlideIn(key: ValueKey(child.id), child: _Cover(child: child)),
              SectionHeader(t.comingUp),
              _ComingUp(child: child, home: home),
            ],
          );
        },
      ),
    );
  }
}

String _firstName(String name) => name.trim().split(RegExp(r'\s+')).first;

String _initials(String name) {
  final words = name.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
  if (words.isEmpty) return '?';
  return words.take(2).map((w) => w.characters.first).join().toUpperCase();
}

/// The child as an exercise book: a teal cover stitched down the left, a white label with ruled
/// fields, today's round stamp, and the month in three figures.
class _Cover extends StatelessWidget {
  const _Cover({required this.child});

  final Child child;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final ink = context.school.ink;
    final present = (child.month[AttendanceStatus.present] ?? 0) + (child.month[AttendanceStatus.late] ?? 0);
    final taken = present + (child.month[AttendanceStatus.absent] ?? 0);
    final rate = taken == 0 ? '—' : '${context.number((present * 100 / taken).round())}%';

    return Material(
      color: ink,
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: () => context.push('/child/${child.id}'),
        child: CustomPaint(
          painter: const _Stitches(),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(28, 16, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    _Label(child: child),
                    Positioned(right: 4, top: -10, child: _Stamp(child: child)),
                  ],
                ),
                const SizedBox(height: 14),
                IntrinsicHeight(
                  child: Row(
                    children: [
                      _Figure(value: rate, label: t.attendanceThisMonth),
                      const VerticalDivider(width: 24, color: Color(0x29FFFFFF)),
                      _Figure(value: child.hasDues ? context.money(child.duesTotal) : t.noneShort, label: t.feesDueLower),
                      const VerticalDivider(width: 24, color: Color(0x29FFFFFF)),
                      _Figure(value: context.number(child.homeworkTotal), label: t.homeworkToDo),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The stitching down the cover's spine: a dashed line in the logo's mint.
class _Stitches extends CustomPainter {
  const _Stitches();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0x7334CCB5)
      ..strokeWidth = 2;
    for (var y = 14.0; y < size.height - 14; y += 9) {
      canvas.drawLine(Offset(13, y), Offset(13, (y + 5).clamp(0, size.height - 14)), paint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// The cover's label: the fields a child writes on an exercise book, on dotted lines.
class _Label extends StatelessWidget {
  const _Label({required this.child});

  final Child child;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 8, 14, 6),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
      child: Column(
        children: [
          // room on the right for the stamp
          Padding(
            padding: const EdgeInsets.only(right: 76),
            child: _Field(
              label: t.fieldName,
              value: context.pick(child.nameEn, child.nameBn),
              style: serif.copyWith(fontSize: 19, color: const Color(0xFF102321)),
            ),
          ),
          Row(
            children: [
              Expanded(child: _Field(label: t.className, value: child.className ?? '—', stacked: true)),
              const SizedBox(width: 12),
              Expanded(child: _Field(label: t.fieldSection, value: child.sectionName ?? '—', stacked: true)),
              const SizedBox(width: 12),
              Expanded(child: _Field(label: t.roll, value: child.rollNumber ?? '—', stacked: true)),
            ],
          ),
        ],
      ),
    );
  }
}

/// One field of the label on its ruled line: the label beside the value, or (`stacked`, for the
/// narrow class / section / roll fields) small above it, as on a printed form.
class _Field extends StatelessWidget {
  const _Field({required this.label, required this.value, this.style, this.stacked = false});

  final String label;
  final String value;
  final TextStyle? style;
  final bool stacked;

  @override
  Widget build(BuildContext context) {
    final labelText = Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.palette.muted, height: 1.2));
    final valueText = Text(
      value,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: style ?? const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Color(0xFF102321)),
    );
    return CustomPaint(
      painter: const _DottedRule(),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(0, 6, 0, 5),
        child: stacked
            ? Column(crossAxisAlignment: CrossAxisAlignment.start, children: [labelText, valueText])
            : Row(
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: [labelText, const SizedBox(width: 8), Expanded(child: valueText)],
              ),
      ),
    );
  }
}

/// The ruled line under a field, dashed in a pale teal.
class _DottedRule extends CustomPainter {
  const _DottedRule();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFFA9CDC8)
      ..strokeWidth = 1;
    final y = size.height - 0.5;
    for (var x = 0.0; x < size.width; x += 6) {
      canvas.drawLine(Offset(x, y), Offset((x + 3).clamp(0, size.width), y), paint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Today's attendance as a round rubber stamp, tilted: present, late, absent, on leave, or not
/// marked yet.
class _Stamp extends StatelessWidget {
  const _Stamp({required this.child});

  final Child child;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final status = child.today;
    final color = status?.color ?? context.palette.muted;
    final checkIn = child.checkInAt;
    final under = status == null ? t.today : (checkIn != null ? context.time(checkIn) : t.today);

    return Transform.rotate(
      angle: -0.21,
      child: Container(
        width: 80,
        height: 80,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: 0.94),
          border: Border.all(color: color, width: 2.5),
          boxShadow: [
            const BoxShadow(color: Colors.white, spreadRadius: 3),
            BoxShadow(color: color.withValues(alpha: 0.35), spreadRadius: 4.5),
          ],
        ),
        padding: const EdgeInsets.all(6),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            FittedBox(
              child: Text(status?.label(t) ?? t.notMarkedYet, style: serif.copyWith(color: color, fontSize: 16, height: 1.1)),
            ),
            Text(under, style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w600)),
          ],
        ),
      ),
    );
  }
}

class _Figure extends StatelessWidget {
  const _Figure({required this.value, required this.label});

  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(value, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700, height: 1.2)),
          ),
          Text(label, maxLines: 2, style: TextStyle(color: Colors.white.withValues(alpha: 0.72), fontSize: 12, height: 1.25)),
        ],
      ),
    );
  }
}

/// What is coming up for the child, soonest first: fees owed and released admit cards on top,
/// then homework due and the school's holidays by date.
class _ComingUp extends StatelessWidget {
  const _ComingUp({required this.child, required this.home});

  final Child child;
  final FamilyHome home;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final base = '/child/${child.id}';
    final ink = context.school.ink;

    final dated = <(String, Widget)>[
      for (final hw in child.homework)
        (
          hw.dueDate,
          _Row(
            tile: _DayTile(date: hw.dueDate),
            title: '${context.pick(hw.subjectEn, hw.subjectBn)} · ${t.homework}',
            subtitle: hw.title,
            trailing: _dueLabel(context, hw.dueDate),
            onTap: () => context.push('$base/homework/${hw.id}', extra: hw),
          ),
        ),
      for (final h in home.upcoming)
        (
          h.from,
          _Row(
            tile: _DayTile(date: h.from),
            title: context.pick(h.nameEn, h.nameBn).isEmpty ? t.holiday : context.pick(h.nameEn, h.nameBn),
            subtitle: h.from == h.to ? t.holiday : '${context.day(h.from)} – ${context.day(h.to)}',
          ),
        ),
    ]..sort((a, b) => a.$1.compareTo(b.$1));

    final rows = <Widget>[
      if (child.hasDues)
        _Row(
          tile: const _IconTile(icon: Icons.account_balance_wallet_rounded),
          title: t.feesDueAmount(context.money(child.duesTotal)),
          subtitle: t.feesCountLine(context.number(child.fees.length)),
          trailing: home.onlinePayment
              ? FilledButton(
                  style: FilledButton.styleFrom(minimumSize: const Size(0, 38), padding: const EdgeInsets.symmetric(horizontal: 16)),
                  onPressed: () => context.push('$base/pay'),
                  child: Text(t.pay),
                )
              : null,
          onTap: () => context.push('$base/fees'),
        ),
      for (final exam in child.admitCards)
        _Row(
          tile: const _IconTile(icon: Icons.badge_rounded),
          title: context.pick(exam.nameEn, exam.nameBn),
          subtitle: t.admitCardIsReady,
          onTap: () => context.push('$base/admit-card/${exam.id}'),
        ),
      ...dated.take(5).map((e) => e.$2),
    ];

    if (rows.isEmpty) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Row(
            children: [
              Icon(Icons.check_circle_outline_rounded, color: ink),
              const SizedBox(width: 12),
              Expanded(child: Text(t.noHomework, style: TextStyle(color: context.palette.muted))),
            ],
          ),
        ),
      );
    }
    return Card(
      child: Column(
        children: [
          for (final (i, row) in rows.indexed) ...[
            if (i > 0) const Divider(height: 1),
            row,
          ],
        ],
      ),
    );
  }

  Widget? _dueLabel(BuildContext context, String date) {
    final t = AppLocalizations.of(context);
    final days = DateTime.parse(date).difference(DateUtils.dateOnly(DateTime.now())).inDays;
    final soon = AttendanceStatus.late.color;
    return switch (days) {
      0 => Pill(t.dueToday, color: soon),
      1 => Pill(t.dueTomorrow, color: soon),
      > 1 => Pill(t.dueInDays(context.number(days)), color: context.school.ink),
      _ => null,
    };
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.tile, required this.title, required this.subtitle, this.trailing, this.onTap});

  final Widget tile;
  final String title;
  final String subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 66),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
          child: Row(
            children: [
              tile,
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: Theme.of(context).textTheme.titleSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                    Text(subtitle, style: TextStyle(color: context.palette.muted, fontSize: 13), maxLines: 1, overflow: TextOverflow.ellipsis),
                  ],
                ),
              ),
              // a pill or a button: never wider than a third of the row, shrunk to fit if it must
              if (trailing != null) ...[
                const SizedBox(width: 8),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 112),
                  child: FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerRight, child: trailing),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// A calendar leaf: the weekday over the day of the month.
class _DayTile extends StatelessWidget {
  const _DayTile({required this.date});

  final String date;

  @override
  Widget build(BuildContext context) {
    final ink = context.school.ink;
    final d = DateTime.parse(date);
    return Container(
      width: 46,
      height: 46,
      decoration: BoxDecoration(color: context.school.wash, borderRadius: BorderRadius.circular(12)),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(context.weekdayName(d.weekday % 7).characters.take(3).toString(), style: TextStyle(color: ink, fontSize: 11, fontWeight: FontWeight.w600, height: 1.1)),
          Text(context.number(d.day), style: serif.copyWith(color: ink, fontSize: 19, height: 1.1)),
        ],
      ),
    );
  }
}

class _IconTile extends StatelessWidget {
  const _IconTile({required this.icon});

  final IconData icon;

  @override
  Widget build(BuildContext context) => Container(
        width: 46,
        height: 46,
        decoration: BoxDecoration(color: context.school.wash, borderRadius: BorderRadius.circular(12)),
        child: Icon(icon, color: context.school.ink),
      );
}

/// "Class Six · A · Roll 12".
String classLine(BuildContext context, Child child) {
  final t = AppLocalizations.of(context);
  final className = [child.className, child.sectionName].whereType<String>().join(' · ');
  return t.classAndRoll(className, child.rollNumber ?? '-');
}
