import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sncmt/core/theme.dart';

void main() {
  test('a school without a colour is Teal, as on its website', () {
    expect(accentOf(null).ink, accentOf('TEAL').ink);
    // a colour this build doesn't know yet looks like the default, not like nothing
    expect(accentOf('SOME_NEW_COLOUR').ink, accentOf('TEAL').ink);
  });

  test('every website colour has its own shades, Deep teal included', () {
    for (final key in ['NAVY', 'BLUE', 'INDIGO', 'VIOLET', 'MAROON', 'TEAL', 'DEEP_TEAL', 'SLATE', 'GOLDEN', 'CREAM']) {
      final accent = accentOf(key);
      expect(key == 'TEAL' || accent.ink != accentOf('TEAL').ink, isTrue, reason: key);
    }
    expect(accentOf('DEEP_TEAL').ink, const Color(0xFF094A63));
  });

  test('the theme carries the school colours for the panel and the bottom bar', () {
    final theme = buildTheme(accentOf('MAROON'), Brightness.light);
    final school = theme.extension<SchoolColors>()!;
    expect(school.ink, accentOf('MAROON').ink);
    // buttons in the deep shade, white on it
    expect(theme.colorScheme.primary, accentOf('MAROON').ink);
    expect(theme.colorScheme.onPrimary, Colors.white);
  });
}
