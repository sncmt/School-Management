import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sncmt/core/theme.dart';
import 'package:sncmt/features/auth/auth_controller.dart';
import 'package:sncmt/features/guardian/family.dart';
import 'package:sncmt/features/home/app_shell.dart';
import 'package:sncmt/features/home/guardian_home.dart';
import 'package:sncmt/features/home/teacher_home.dart';
import 'package:sncmt/features/teacher/teacher.dart';
import 'package:sncmt/l10n/app_localizations.dart';

// Two children, one present with dues and homework, one absent with nothing owed: GET /family
// as the server sends it (FamilyService.getHome).
const _home = '''
{
  "children": [
    {
      "id": "s1", "nameEn": "Rahim Uddin", "nameBn": "রহিম উদ্দিন", "photo": null,
      "enrollment": { "rollNumber": "12", "class": { "name": "Six" }, "section": { "name": "A", "isDefault": false } },
      "homework": { "total": 1, "items": [ { "id": "h1", "title": "Exercise 2.1, questions 1 to 5", "instructions": "", "assignedOn": "2099-01-01",
        "dueDate": "2099-01-04", "fullMarks": null, "subject": { "nameEn": "Mathematics", "nameBn": "গণিত" }, "attachments": [], "check": null } ] },
      "admitCards": [ { "id": "x1", "nameEn": "Annual examination", "nameBn": "বার্ষিক পরীক্ষা" } ],
      "attendance": { "today": { "status": "PRESENT", "checkInAt": "2099-01-01T01:52:00.000Z" }, "month": { "present": 20, "late": 1, "absent": 1, "leave": 0 } },
      "dues": { "total": "2500.00", "fees": [ { "id": "f1", "month": 1, "year": 2099, "description": null, "feeType": { "nameEn": "Tuition", "nameBn": null }, "due": "2500.00" } ] }
    },
    {
      "id": "s2", "nameEn": "Nusrat Jahan", "nameBn": null, "photo": null,
      "enrollment": { "rollNumber": "5", "class": { "name": "Three" }, "section": { "name": "Default", "isDefault": true } },
      "homework": { "total": 0, "items": [] },
      "admitCards": [],
      "attendance": { "today": { "status": "ABSENT", "checkInAt": null }, "month": { "present": 0, "late": 0, "absent": 0, "leave": 0 } },
      "dues": { "total": "0.00", "fees": [] }
    }
  ],
  "upcoming": [ { "nameEn": "Victory Day", "nameBn": "বিজয় দিবস", "from": "2099-12-16", "to": "2099-12-16" } ],
  "onlinePayment": { "enabled": true }
}
''';

const _me = Me(
  fullname: 'Abdul Karim',
  phone: '01712345678',
  roles: {'GUARDIAN'},
  canChangeOwnPassword: true,
  permissions: {},
  schoolNameEn: 'Demo High School & College',
);

/// A phone of `width` logical pixels, in `locale`.
Future<void> _pump(WidgetTester tester, Widget child, {double width = 390, String locale = 'en'}) async {
  tester.view.physicalSize = Size(width * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      theme: buildTheme(appAccent, Brightness.light),
      locale: Locale(locale),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: child,
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  test('no string is defined twice (the second would silently win)', () {
    for (final file in ['lib/l10n/app_en.arb', 'lib/l10n/app_bn.arb']) {
      final keys = RegExp(r'^\s*"([^"@][^"]*)":', multiLine: true).allMatches(File(file).readAsStringSync()).map((m) => m[1]!).toList();
      final seen = <String>{};
      final twice = [for (final k in keys) if (!seen.add(k)) k];
      expect(twice, isEmpty, reason: file);
    }
  });

  for (final locale in ['en', 'bn']) {
    testWidgets('the bookmark bar draws and moves its ribbon ($locale)', (tester) async {
      var selected = 0;
      await _pump(
        tester,
        StatefulBuilder(
          builder: (context, setState) => Scaffold(
            bottomNavigationBar: BookmarkBar(
              selected: selected,
              onSelect: (i) => setState(() => selected = i),
              items: const [
                (icon: Icons.home_outlined, selectedIcon: Icons.home_rounded, label: 'Home', count: 0),
                (icon: Icons.chat_bubble_outline_rounded, selectedIcon: Icons.chat_bubble_rounded, label: 'Messages', count: 3),
                (icon: Icons.campaign_outlined, selectedIcon: Icons.campaign_rounded, label: 'Notices', count: 120),
                (icon: Icons.person_outline_rounded, selectedIcon: Icons.person_rounded, label: 'Profile', count: 0),
              ],
            ),
          ),
        ),
        width: 320,
        locale: locale,
      );
      expect(find.text('99+'), findsOneWidget);
      await tester.tap(find.text('Messages'));
      await tester.pumpAndSettle();
      expect(selected, 1);
      expect(tester.takeException(), isNull);
    });
  }

  for (final (width, locale) in [(390.0, 'en'), (320.0, 'en'), (360.0, 'bn')]) {
    testWidgets('the teacher home draws the class on now and the day at $width px ($locale)', (tester) async {
      // GET /routine/me/day: a class running all day (always "on now"), a substitution, one not held
      Map<String, dynamic> cls(int n, String from, String to, String subject, {String role = 'OWN', bool held = true}) => {
            'weekday': 3, 'periodNumber': n, 'startTime': from, 'endTime': to, 'role': role, 'held': held,
            'subject': {'nameEn': subject, 'nameBn': null}, 'class': {'name': 'Six'},
            'sections': [{'id': 'sec$n', 'name': 'A', 'isDefault': false}],
          };
      final day = TeacherDay.fromJson({
        'date': '2099-01-07',
        'day': {'isSchoolDay': true, 'source': null},
        'classes': [
          cls(1, '00:00', '23:59', 'Mathematics'),
          cls(2, '23:59', '23:59', 'General Science', role: 'SUBSTITUTE'),
          cls(3, '23:59', '23:59', 'Bangladesh and Global Studies', held: false),
        ],
      });
      final access = RollCallAccess(canMarkAny: false, classTeacherOf: [SectionRef(id: 'sec1', className: 'Six', sectionName: 'A')]);
      await _pump(
        tester,
        ProviderScope(
          overrides: [
            myDayProvider.overrideWith((ref) async => day),
            rollCallAccessProvider.overrideWith((ref) async => access),
          ],
          child: const Scaffold(body: TeacherHome(me: _me)),
        ),
        width: width,
        locale: locale,
      );
      expect(tester.takeException(), isNull);
      // the hero offers this section's roll call: the teacher is its class teacher
      expect(find.byIcon(Icons.fact_check_rounded), findsWidgets);
    });

    testWidgets('the guardian home draws the khata cover at $width px ($locale)', (tester) async {
      final home = FamilyHome.fromJson(jsonDecode(_home) as Map<String, dynamic>);
      await _pump(
        tester,
        ProviderScope(
          overrides: [familyHomeProvider.overrideWith((ref) async => home)],
          child: const Scaffold(body: GuardianHome(me: _me)),
        ),
        width: width,
        locale: locale,
      );
      expect(tester.takeException(), isNull);
      // the first child's cover, then the other child's
      expect(find.text('12'), findsOneWidget);
      await tester.tap(find.text('Nusrat'));
      await tester.pumpAndSettle();
      expect(find.text('5'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
