import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/push.dart';
import 'core/theme.dart';
import 'features/language/locale_controller.dart';
import 'features/school/school.dart';
import 'l10n/app_localizations.dart';
import 'router.dart';

class SncmtApp extends ConsumerWidget {
  const SncmtApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // the school's own colour once one is chosen (refreshed on each launch: school.dart)
    final accent = accentOf(ref.watch(schoolProvider.select((s) => s?.accentColor)));
    // push notifications live as long as the app
    ref.watch(pushProvider);

    return MaterialApp.router(
      title: 'SNCMT',
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: scaffoldMessengerKey,
      routerConfig: ref.watch(routerProvider),
      theme: buildTheme(accent, Brightness.light),
      darkTheme: buildTheme(accent, Brightness.dark),
      // before the first choice: the phone's language if it's one of ours, else Bangla
      locale: ref.watch(localeProvider),
      supportedLocales: supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
    );
  }
}
