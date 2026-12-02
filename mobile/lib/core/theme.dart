import 'package:flutter/material.dart';

/*
 * The design: "the School Register, in your pocket", the website's look (DESIGN.md) on a phone.
 * White paper on a cool grey desk, cards outlined by a hairline instead of shadows, small
 * corners; the school's own colour for its identity (the header panel, the bottom bar, buttons);
 * Merit Gold only to say "you are here"; serif headings (Tinos, with Noto Serif Bengali for
 * Bangla letters) over Hind Siliguri text.
 */

/// One school colour, as the website draws it (client/lib/theme/accents.ts, converted to sRGB).
class Accent {
  const Accent({required this.ink, required this.brand, required this.soft, required this.darkBrand, required this.darkSoft});

  /// The deep shade: the header panel, the bottom bar and buttons, white text on it. The same
  /// in dark mode (the website's --brand-ink).
  final Color ink;

  /// Highlights and links on white (--brand).
  final Color brand;

  /// The pale tint for soft fills (--brand-soft).
  final Color soft;

  /// --brand and --brand-soft in dark mode.
  final Color darkBrand;
  final Color darkSoft;
}

/// Same keys as ACCENT_COLORS on the website.
const _accents = <String, Accent>{
  'BLUE': Accent(ink: Color(0xFF082D60), brand: Color(0xFF285CC2), soft: Color(0xFFE7F0FE), darkBrand: Color(0xFF5889E6), darkSoft: Color(0xFF1D2B44)),
  'NAVY': Accent(ink: Color(0xFF0A245F), brand: Color(0xFF173A76), soft: Color(0xFFE6EFFC), darkBrand: Color(0xFF80A5E3), darkSoft: Color(0xFF1A2941)),
  'INDIGO': Accent(ink: Color(0xFF2C2675), brand: Color(0xFF4D45BB), soft: Color(0xFFEBEEFF), darkBrand: Color(0xFF8285EB), darkSoft: Color(0xFF262748)),
  'VIOLET': Accent(ink: Color(0xFF461F6E), brand: Color(0xFF793FB5), soft: Color(0xFFF3ECFF), darkBrand: Color(0xFFAB7FE4), darkSoft: Color(0xFF342646)),
  'MAROON': Accent(ink: Color(0xFF5B1622), brand: Color(0xFF852535), soft: Color(0xFFFDEBEC), darkBrand: Color(0xFFD87880), darkSoft: Color(0xFF412023)),
  'TEAL': Accent(ink: Color(0xFF004848), brand: Color(0xFF007373), soft: Color(0xFFE0F5F5), darkBrand: Color(0xFF49B8B8), darkSoft: Color(0xFF073232)),
  'DEEP_TEAL': Accent(ink: Color(0xFF094A63), brand: Color(0xFF12607E), soft: Color(0xFFE3F3FB), darkBrand: Color(0xFF65AFD2), darkSoft: Color(0xFF0F2F3D)),
  'SLATE': Accent(ink: Color(0xFF293442), brand: Color(0xFF3E4E63), soft: Color(0xFFEDF0F6), darkBrand: Color(0xFF98A6B8), darkSoft: Color(0xFF242930)),
  'GOLDEN': Accent(ink: Color(0xFF6B430D), brand: Color(0xFF9D6800), soft: Color(0xFFFDF1D4), darkBrand: Color(0xFFE1AF4A), darkSoft: Color(0xFF3B2B0D)),
  'CREAM': Accent(ink: Color(0xFF573C27), brand: Color(0xFF8A5E36), soft: Color(0xFFFBF3E1), darkBrand: Color(0xFFD4B186), darkSoft: Color(0xFF372C1D)),
};

/// The school's colour; a school that never chose one is Teal, as on its website.
Accent accentOf(String? key) => _accents[key] ?? _accents['TEAL']!;

/// Corner radii, so every screen rounds alike (the website: 8 px cards, 4 px controls; a step
/// rounder for fingers).
class Radii {
  static const card = 12.0;
  static const control = 10.0;
  static const tile = 12.0;
}

/// The heading face: Tinos for Latin letters, Noto Serif Bengali for Bangla ones.
const serif = TextStyle(fontFamily: 'Tinos', fontFamilyFallback: ['NotoSerifBengali'], fontWeight: FontWeight.w700);

/// Neutral colours the colour scheme has no exact role for.
class Palette extends ThemeExtension<Palette> {
  const Palette({required this.canvas, required this.hairline, required this.muted, required this.field});

  /// The desk behind the cards.
  final Color canvas;

  /// Card and divider outlines.
  final Color hairline;

  /// Secondary text: dates, hints, captions.
  final Color muted;

  /// Quiet fills: tracks, segmented controls, placeholders.
  final Color field;

  static const light = Palette(
    canvas: Color(0xFFF3F5F8),
    hairline: Color(0xFFE3E6EB),
    muted: Color(0xFF586170),
    field: Color(0xFFECEFF3),
  );

  static const dark = Palette(
    canvas: Color(0xFF0D1117),
    hairline: Color(0xFF232A35),
    muted: Color(0xFF9AA4B2),
    field: Color(0xFF1A202A),
  );

  @override
  Palette copyWith({Color? canvas, Color? hairline, Color? muted, Color? field}) => Palette(
        canvas: canvas ?? this.canvas,
        hairline: hairline ?? this.hairline,
        muted: muted ?? this.muted,
        field: field ?? this.field,
      );

  @override
  Palette lerp(Palette? other, double t) => other == null
      ? this
      : Palette(
          canvas: Color.lerp(canvas, other.canvas, t)!,
          hairline: Color.lerp(hairline, other.hairline, t)!,
          muted: Color.lerp(muted, other.muted, t)!,
          field: Color.lerp(field, other.field, t)!,
        );
}

/// The school's colours as the screens use them.
class SchoolColors extends ThemeExtension<SchoolColors> {
  const SchoolColors({required this.ink, required this.brand, required this.wash});

  /// The header panel and the bottom bar: the school's deep shade, white on it, in both modes.
  final Color ink;

  /// Links and highlights ("See all").
  final Color brand;

  /// Soft fills: the dues card, today's class.
  final Color wash;

  /// Merit Gold, the "you are here" mark on the school's colour; never for text or buttons.
  static const gold = Color(0xFFF1BA4B);

  /// The same gold on white.
  static const goldDeep = Color(0xFFCD9219);

  @override
  SchoolColors copyWith({Color? ink, Color? brand, Color? wash}) =>
      SchoolColors(ink: ink ?? this.ink, brand: brand ?? this.brand, wash: wash ?? this.wash);

  @override
  SchoolColors lerp(SchoolColors? other, double t) => other == null
      ? this
      : SchoolColors(
          ink: Color.lerp(ink, other.ink, t)!,
          brand: Color.lerp(brand, other.brand, t)!,
          wash: Color.lerp(wash, other.wash, t)!,
        );
}

extension PaletteOf on BuildContext {
  Palette get palette => Theme.of(this).extension<Palette>()!;
  SchoolColors get school => Theme.of(this).extension<SchoolColors>()!;
}

ThemeData buildTheme(Accent accent, Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final palette = dark ? Palette.dark : Palette.light;
  final text0 = dark ? const Color(0xFFE8EBF0) : const Color(0xFF14181F);
  final card = dark ? const Color(0xFF151B24) : Colors.white;
  final brand = dark ? accent.darkBrand : accent.brand;
  final wash = dark ? accent.darkSoft : accent.soft;
  // buttons and selections: the deep shade on white, the light one on the dark desk
  final primary = dark ? accent.darkBrand : accent.ink;

  // fidelity: the school's colour stays itself instead of drifting to a pastel
  final scheme = ColorScheme.fromSeed(
    seedColor: accent.brand,
    brightness: brightness,
    dynamicSchemeVariant: DynamicSchemeVariant.fidelity,
  ).copyWith(
    primary: primary,
    onPrimary: dark ? const Color(0xFF0D1117) : Colors.white,
    primaryContainer: wash,
    onPrimaryContainer: dark ? accent.darkBrand : accent.ink,
    secondary: brand,
    surface: card,
    onSurface: text0,
    onSurfaceVariant: palette.muted,
    outline: palette.hairline,
    outlineVariant: palette.hairline,
    surfaceContainerLowest: card,
    surfaceContainerLow: card,
    surfaceContainer: palette.field,
    surfaceContainerHigh: palette.field,
    surfaceContainerHighest: palette.hairline,
  );

  final base = ThemeData(colorScheme: scheme, useMaterial3: true, fontFamily: 'HindSiliguri');
  final text = base.textTheme.apply(bodyColor: text0, displayColor: text0).copyWith(
        // headings in the register's serif
        headlineMedium: serif.copyWith(fontSize: 28, height: 1.2, letterSpacing: -0.3, color: text0),
        headlineSmall: serif.copyWith(fontSize: 24, height: 1.2, letterSpacing: -0.2, color: text0),
        titleLarge: serif.copyWith(fontSize: 21, height: 1.25, color: text0),
        // the rest in Hind Siliguri
        titleMedium: base.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600, color: text0),
        titleSmall: base.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600, color: text0),
        bodyLarge: base.textTheme.bodyLarge?.copyWith(height: 1.5, color: text0),
        bodyMedium: base.textTheme.bodyMedium?.copyWith(height: 1.45, color: text0),
        bodySmall: base.textTheme.bodySmall?.copyWith(color: palette.muted),
        labelLarge: base.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600, letterSpacing: 0.1),
      );

  final controlShape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control));
  const controlSize = Size.fromHeight(52);
  OutlineInputBorder outline(Color color, [double width = 1]) =>
      OutlineInputBorder(borderRadius: BorderRadius.circular(Radii.control), borderSide: BorderSide(color: color, width: width));

  return base.copyWith(
    textTheme: text,
    scaffoldBackgroundColor: palette.canvas,
    extensions: [palette, SchoolColors(ink: accent.ink, brand: brand, wash: wash)],
    splashFactory: InkSparkle.splashFactory,
    pageTransitionsTheme: const PageTransitionsTheme(
      builders: {TargetPlatform.android: FadeForwardsPageTransitionsBuilder()},
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: palette.canvas,
      foregroundColor: text0,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: text.titleLarge,
    ),
    cardTheme: CardThemeData(
      color: card,
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 10),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.card),
        side: BorderSide(color: palette.hairline),
      ),
      clipBehavior: Clip.antiAlias,
    ),
    dividerTheme: DividerThemeData(color: palette.hairline, thickness: 1, space: 24),
    listTileTheme: ListTileThemeData(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.card)),
      titleTextStyle: text.titleSmall?.copyWith(fontSize: 15),
      subtitleTextStyle: text.bodyMedium?.copyWith(color: palette.muted, fontSize: 13.5),
      iconColor: palette.muted,
    ),
    // white fields with a hairline; the school's colour around the one being typed in
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: card,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 15),
      border: outline(palette.hairline),
      enabledBorder: outline(palette.hairline),
      focusedBorder: outline(primary, 1.6),
      errorBorder: outline(scheme.error, 1.2),
      focusedErrorBorder: outline(scheme.error, 1.6),
      labelStyle: TextStyle(color: palette.muted),
      hintStyle: TextStyle(color: palette.muted.withValues(alpha: 0.7)),
      prefixIconColor: palette.muted,
      suffixIconColor: palette.muted,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: controlSize, shape: controlShape, textStyle: text.labelLarge?.copyWith(fontSize: 16)),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: controlSize,
        shape: controlShape,
        side: BorderSide(color: palette.hairline),
        backgroundColor: card,
        foregroundColor: text0,
        textStyle: text.labelLarge?.copyWith(fontSize: 16),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(shape: controlShape, foregroundColor: brand, textStyle: text.labelLarge),
    ),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      elevation: 2,
      highlightElevation: 4,
      backgroundColor: primary,
      foregroundColor: scheme.onPrimary,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: card,
      selectedColor: primary,
      side: BorderSide(color: palette.hairline),
      shape: const StadiumBorder(),
      labelStyle: text.labelMedium?.copyWith(color: text0, fontWeight: FontWeight.w600),
      secondaryLabelStyle: text.labelMedium?.copyWith(color: scheme.onPrimary, fontWeight: FontWeight.w600),
      checkmarkColor: scheme.onPrimary,
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: SegmentedButton.styleFrom(
        side: BorderSide(color: palette.hairline),
        selectedBackgroundColor: wash,
        selectedForegroundColor: dark ? accent.darkBrand : accent.ink,
        shape: controlShape,
      ),
    ),
    tabBarTheme: TabBarThemeData(
      labelStyle: text.labelLarge,
      labelColor: dark ? accent.darkBrand : accent.ink,
      unselectedLabelStyle: text.labelLarge?.copyWith(fontWeight: FontWeight.w500),
      unselectedLabelColor: palette.muted,
      indicatorColor: dark ? accent.darkBrand : accent.ink,
      dividerColor: palette.hairline,
      indicatorSize: TabBarIndicatorSize.label,
      indicator: UnderlineTabIndicator(
        borderSide: BorderSide(color: dark ? accent.darkBrand : accent.ink, width: 3),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
      ),
    ),
    badgeTheme: BadgeThemeData(backgroundColor: const Color(0xFFE5484D), textColor: Colors.white),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control)),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: card,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.card)),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: card,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(Radii.card + 8))),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(color: primary, linearTrackColor: palette.hairline),
  );
}
