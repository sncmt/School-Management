import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api_client.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/ui.dart';
import 'auth_controller.dart';

/// While the saved session is checked on launch; "Try again" when the server can't be reached.
class SplashScreen extends ConsumerWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final auth = ref.watch(authProvider);
    final error = auth.error;
    final failed = error != null && !auth.isLoading;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
      backgroundColor: context.school.ink,
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const BrandMark(size: 88, onDark: true),
              const SizedBox(height: 22),
              const GoldMark(),
              const SizedBox(height: 14),
              Text('SNCMT', style: serif.copyWith(color: Colors.white, fontSize: 32, letterSpacing: 1.5)),
              const SizedBox(height: 4),
              Text(t.appTagline, textAlign: TextAlign.center, style: TextStyle(color: Colors.white.withValues(alpha: 0.78))),
              const SizedBox(height: 36),
              if (!failed)
                SizedBox(
                  width: 120,
                  child: LinearProgressIndicator(
                    minHeight: 3,
                    color: SchoolColors.gold,
                    backgroundColor: Colors.white.withValues(alpha: 0.2),
                    borderRadius: const BorderRadius.all(Radius.circular(3)),
                  ),
                )
              else ...[
                Text(
                  error is ApiException && !error.isNetwork ? error.message : t.networkError,
                  textAlign: TextAlign.center,
                  style: TextStyle(color: Colors.white.withValues(alpha: 0.85)),
                ),
                const SizedBox(height: 20),
                FilledButton.tonalIcon(
                  style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: context.school.ink, minimumSize: const Size(0, 48)),
                  icon: const Icon(Icons.refresh_rounded),
                  label: Text(t.retry),
                  onPressed: () => ref.invalidate(authProvider),
                ),
              ],
            ],
          ),
        ),
      ),
    ),
    );
  }
}
