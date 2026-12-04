import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sncmt/core/theme.dart';

void main() {
  test('the app is Teal, the website\'s Teal', () {
    // client/lib/theme/accents.ts TEAL, light: brand oklch(0.5 0.09 195), ink oklch(0.36 0.07 195)
    expect(appAccent.brand, const Color(0xFF007373));
    expect(appAccent.ink, const Color(0xFF004848));
  });

  test('the theme carries the colours for the panel and the bottom bar', () {
    final theme = buildTheme(appAccent, Brightness.light);
    final colors = theme.extension<SchoolColors>()!;
    expect(colors.ink, appAccent.ink);
    // buttons in the deep shade, white on it
    expect(theme.colorScheme.primary, appAccent.ink);
    expect(theme.colorScheme.onPrimary, Colors.white);
    // the panel and bar stay deep in dark mode too
    expect(buildTheme(appAccent, Brightness.dark).extension<SchoolColors>()!.ink, appAccent.ink);
  });
}
