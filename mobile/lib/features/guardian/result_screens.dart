import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/ui.dart';
import 'family.dart';
import 'results.dart';

final _passColor = AttendanceStatus.present.color;
final _failColor = AttendanceStatus.absent.color;

/// The headline of a result: "GPA 4.50 (A)" for a graded result, else "82.5%".
String resultHeadline(BuildContext context, {num? gpa, String? grade, required num percentage}) {
  final t = AppLocalizations.of(context);
  if (gpa == null) return '${context.number(percentage)}%';
  final points = t.gpaValue(context.number(gpa));
  return grade == null ? points : '$points ($grade)';
}

class PassChip extends StatelessWidget {
  const PassChip({super.key, required this.passed});

  final bool passed;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Pill(passed ? t.passed : t.failed, color: passed ? _passColor : _failColor);
  }
}

/// The child page's list of published results; each opens its marksheet.
class ResultList extends ConsumerWidget {
  const ResultList({super.key, required this.childId});

  final String childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final results = ref.watch(resultsProvider(childId));
    final list = results.value;
    Widget inCard(Widget child) => Card(margin: EdgeInsets.zero, child: child);

    if (list == null) {
      return inCard(
        results.hasError
            ? TextButton(onPressed: () => ref.invalidate(resultsProvider(childId)), child: Text(t.retry))
            : const Padding(padding: EdgeInsets.all(16), child: LinearProgressIndicator()),
      );
    }
    if (list.isEmpty) {
      return inCard(Padding(padding: const EdgeInsets.all(16), child: Text(t.noResults, style: TextStyle(color: context.palette.muted))));
    }
    return inCard(
      Column(
        children: [
          for (final (i, r) in list.indexed) ...[
            if (i > 0) const Divider(height: 1, indent: 68),
            ListTile(
              leading: const IconBadge(Icons.workspace_premium_rounded, size: 40),
              title: Text(context.pick(r.examEn, r.examBn)),
              subtitle: Text([resultHeadline(context, gpa: r.gpa, grade: r.grade, percentage: r.percentage), ?r.year].join(' · ')),
              trailing: PassChip(passed: r.passed),
              onTap: () => context.push('/child/$childId/results/${r.examId}'),
            ),
          ],
        ],
      ),
    );
  }
}

/// One exam's marksheet: the result in a ring, the totals and positions, then every subject
/// as a table.
class MarksheetScreen extends ConsumerWidget {
  const MarksheetScreen({super.key, required this.childId, required this.examId});

  final String childId;
  final String examId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final key = (childId, examId);
    final child = ref.watch(familyHomeProvider).value?.child(childId);
    final value = ref.watch(marksheetProvider(key));
    final sheet = value.value;

    return Scaffold(
      appBar: AppBar(
        title: PageTitle(
          sheet == null ? t.results : context.pick(sheet.examEn, sheet.examBn),
          subtitle: [if (child != null) context.pick(child.nameEn, child.nameBn), ?sheet?.className, ?sheet?.year].join(' · '),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(marksheetProvider(key).future),
        child: AsyncBody(
          value: value,
          onRetry: () => ref.invalidate(marksheetProvider(key)),
          builder: (m) => ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            children: [
              _Summary(m: m),
              SectionHeader(t.subjectResults),
              _SubjectTable(m: m),
              if (m.publishedAt != null)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(t.publishedOn(context.date(m.publishedAt!)), style: Theme.of(context).textTheme.bodySmall),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.m});

  final Marksheet m;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final ink = Theme.of(context).colorScheme.primary;
    final muted = context.palette.muted;
    final gpa = m.gpa;
    final grade = m.grade;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Row(
              children: [
                // the headline figure in a ring: GPA, or the percentage
                Container(
                  width: 84,
                  height: 84,
                  decoration: BoxDecoration(
                    color: context.school.wash,
                    shape: BoxShape.circle,
                    border: Border.all(color: ink.withValues(alpha: 0.18), width: 2),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      FittedBox(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 8),
                          child: Text(
                            gpa != null ? context.number(gpa) : '${context.number(m.percentage)}%',
                            style: serif.copyWith(fontSize: 24, color: ink, height: 1.1),
                          ),
                        ),
                      ),
                      if (gpa != null) Text(t.gpaLabel, style: TextStyle(color: muted, fontSize: 12)),
                    ],
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        children: [
                          PassChip(passed: m.passed),
                          if (grade != null) Pill(t.gradeValue(grade), color: ink),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        t.marksOf(context.number(m.totalMarks), context.number(m.fullMarks)),
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      if (!m.passed && m.failedSubjects > 0)
                        Text(t.failedSubjects(context.number(m.failedSubjects)), style: TextStyle(color: _failColor, fontSize: 13)),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            const Divider(height: 1),
            const SizedBox(height: 12),
            StatRow(
              stats: [
                (value: t.positionOf(context.number(m.sectionPosition), context.number(m.sectionOutOf)), label: t.sectionPosition, color: null),
                (value: t.positionOf(context.number(m.classPosition), context.number(m.classOutOf)), label: t.classPosition, color: null),
                if (m.workingDays > 0)
                  (
                    value: m.attendancePercent == null
                        ? t.daysPresent(context.number(m.present), context.number(m.workingDays))
                        : '${context.number(m.attendancePercent!)}%',
                    label: t.examAttendance,
                    color: null,
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Every subject: its marks (and parts), grade and point, the failed ones in red.
class _SubjectTable extends StatelessWidget {
  const _SubjectTable({required this.m});

  final Marksheet m;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final head = TextStyle(color: context.palette.muted, fontSize: 11.5, fontWeight: FontWeight.w700, letterSpacing: 0.6);

    return Card(
      child: Column(
        children: [
          Container(
            color: context.palette.field.withValues(alpha: 0.6),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(
              children: [
                Expanded(child: Text(t.subjectHeading.toUpperCase(), style: head)),
                SizedBox(width: 78, child: Text(t.marksHeading.toUpperCase(), textAlign: TextAlign.right, style: head)),
                if (m.isGraded) SizedBox(width: 64, child: Text(t.gradeHeading.toUpperCase(), textAlign: TextAlign.right, style: head)),
              ],
            ),
          ),
          for (final (i, s) in m.subjects.indexed) ...[
            if (i > 0) const Divider(height: 1),
            _SubjectRow(subject: s, graded: m.isGraded),
          ],
        ],
      ),
    );
  }
}

class _SubjectRow extends StatelessWidget {
  const _SubjectRow({required this.subject, required this.graded});

  final SubjectResult subject;
  final bool graded;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final s = subject;
    final failed = !s.passed && !s.excluded && !s.isOptional;
    final marks = s.isAbsent ? t.absent : '${context.number(s.marks ?? 0)}/${context.number(s.fullMarks)}';
    final notes = [
      if (s.isOptional) t.optionalSubject,
      if (s.excluded) t.notCounted,
      for (final p in s.parts) '${p.name} ${p.marks == null ? '-' : context.number(p.marks!)}/${context.number(p.fullMarks)}',
    ];
    final grade = s.grade;
    final point = s.point;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(context.pick(s.nameEn, s.nameBn), style: Theme.of(context).textTheme.titleSmall),
                if (notes.isNotEmpty) Text(notes.join(' · '), style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          ),
          SizedBox(
            width: 78,
            child: Text(marks, textAlign: TextAlign.right, style: TextStyle(color: failed ? _failColor : null, fontWeight: FontWeight.w600)),
          ),
          if (graded)
            SizedBox(
              width: 64,
              child: Text(
                grade == null ? '–' : (point == null ? grade : '$grade · ${context.number(point)}'),
                textAlign: TextAlign.right,
                style: TextStyle(fontWeight: FontWeight.w700, color: failed ? _failColor : null),
              ),
            ),
        ],
      ),
    );
  }
}
