import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:gal/gal.dart';
import 'package:go_router/go_router.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/paged_list_view.dart';
import '../../widgets/ui.dart';
import 'family.dart';
import 'fees.dart';
import 'payments.dart';

/// A child's fee payments, newest first: each money receipt, at the office or online; above
/// them what the year's fees come to (from the Fees screen's numbers).
class PaymentHistoryScreen extends ConsumerWidget {
  const PaymentHistoryScreen({super.key, required this.childId});

  final String childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final provider = paymentListProvider(childId);
    final child = ref.watch(familyHomeProvider).value?.child(childId);
    // a failure just leaves the summary out
    final ledger = ref.watch(feeLedgerProvider(childId)).value;

    return Scaffold(
      appBar: AppBar(title: PageTitle(t.paymentHistory, subtitle: child == null ? null : context.pick(child.nameEn, child.nameBn))),
      body: Column(
        children: [
          if (ledger != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 4),
              child: Card(
                margin: EdgeInsets.zero,
                color: context.school.wash,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.card), side: BorderSide(color: context.school.wash)),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: StatRow(
                    stats: [
                      (value: context.money(ledger.paid), label: t.paidThisYear, color: null),
                      (
                        value: context.money(ledger.due),
                        label: t.stillDue,
                        color: (double.tryParse(ledger.due) ?? 0) > 0 ? AttendanceStatus.absent.color : AttendanceStatus.present.color,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          Expanded(
            child: PagedListView<Payment>(
              value: ref.watch(provider),
              empty: t.noPayments,
              onRefresh: () {
                ref.invalidate(feeLedgerProvider(childId));
                return ref.refresh(provider.future);
              },
              onLoadMore: () => ref.read(provider.notifier).loadMore(),
              onRetry: () => ref.invalidate(provider),
              itemBuilder: (context, p) => _PaymentTile(childId: childId, payment: p),
            ),
          ),
        ],
      ),
    );
  }
}

class _PaymentTile extends StatelessWidget {
  const _PaymentTile({required this.childId, required this.payment});

  final String childId;
  final Payment payment;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final p = payment;
    final muted = context.palette.muted;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        onTap: () => context.push('/child/$childId/payments/${p.id}'),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              IconBadge(p.method == PaymentMethod.cash ? Icons.storefront_rounded : Icons.smartphone_rounded, size: 40),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(p.receiptNo, style: Theme.of(context).textTheme.titleSmall),
                    Text('${context.date(p.paidAt)} · ${p.method.label(t)}', style: TextStyle(color: muted, fontSize: 13)),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    context.money(p.amount),
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      color: p.cancelled ? muted : null,
                      decoration: p.cancelled ? TextDecoration.lineThrough : null,
                    ),
                  ),
                  if (p.cancelled) ...[const SizedBox(height: 3), const _CancelledTag()],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CancelledTag extends StatelessWidget {
  const _CancelledTag();

  @override
  Widget build(BuildContext context) => Pill(AppLocalizations.of(context).cancelled, color: AttendanceStatus.absent.color);
}

/// One money receipt, as the school prints it: who paid, for what, how much. "Save" puts a
/// picture of it in the phone's gallery (a picture keeps the Bangla exactly as drawn). A
/// receipt the school has deleted says so instead of an error.
class ReceiptScreen extends ConsumerStatefulWidget {
  const ReceiptScreen({super.key, required this.paymentId});

  final String paymentId;

  @override
  ConsumerState<ReceiptScreen> createState() => _ReceiptScreenState();
}

class _ReceiptScreenState extends ConsumerState<ReceiptScreen> {
  final _paper = GlobalKey();
  bool _saving = false;

  Future<void> _save(Receipt r) async {
    final t = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _saving = true);
    try {
      // Android 10 and older ask once; newer phones need no permission to add a picture
      if (!await Gal.hasPermission() && !await Gal.requestPermission()) {
        messenger.showSnackBar(SnackBar(content: Text(t.receiptSaveDenied)));
        return;
      }
      final boundary = _paper.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      final image = await boundary.toImage(pixelRatio: 3);
      final png = await image.toByteData(format: ui.ImageByteFormat.png);
      image.dispose();
      await Gal.putImageBytes(png!.buffer.asUint8List(), name: 'receipt-${r.receiptNo}');
      messenger.showSnackBar(SnackBar(content: Text(t.receiptSaved)));
    } catch (_) {
      messenger.showSnackBar(SnackBar(content: Text(t.receiptSaveFailed)));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final value = ref.watch(receiptProvider(widget.paymentId));
    final receipt = value.value;
    final error = value.error;
    // deleted by the school (or never there): it no longer counts
    final gone = receipt == null && error is ApiException && error.statusCode == 404;

    return Scaffold(
      appBar: AppBar(
        title: PageTitle(receipt == null ? t.moneyReceipt : t.receiptNo(receipt.receiptNo), subtitle: receipt == null ? null : context.date(receipt.paidAt)),
      ),
      body: gone
          ? EmptyState(icon: Icons.receipt_long_rounded, message: t.receiptCancelledBySchool)
          : RefreshIndicator(
              onRefresh: () => ref.refresh(receiptProvider(widget.paymentId).future),
              child: AsyncBody(
                value: value,
                onRetry: () => ref.invalidate(receiptProvider(widget.paymentId)),
                builder: (r) => ListView(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                  children: [
                    RepaintBoundary(key: _paper, child: _ReceiptPaper(r: r)),
                    const SizedBox(height: 8),
                    Text(t.receiptComputerMade, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
                  ],
                ),
              ),
            ),
      bottomNavigationBar: receipt == null
          ? null
          : ActionBar(
              child: FilledButton.icon(
                onPressed: _saving ? null : () => _save(receipt),
                icon: _saving
                    ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.download_rounded),
                label: Text(t.saveReceipt),
              ),
            ),
    );
  }
}

/// The receipt itself: the part that is saved as a picture.
class _ReceiptPaper extends StatelessWidget {
  const _ReceiptPaper({required this.r});

  final Receipt r;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final muted = context.palette.muted;
    final hairline = context.palette.hairline;
    final stampColor = r.cancelled ? AttendanceStatus.absent.color : AttendanceStatus.present.color;

    Widget row(String label, String value) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 3),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(width: 110, child: Text(label, style: TextStyle(color: muted, fontSize: 13.5))),
              Expanded(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w600))),
            ],
          ),
        );

    return Card(
      margin: EdgeInsets.zero,
      child: Stack(
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 14),
                decoration: BoxDecoration(border: Border(bottom: BorderSide(color: hairline))),
                child: Column(
                  children: [
                    Text(context.pick(r.schoolEn, r.schoolBn),
                        textAlign: TextAlign.center, style: serif.copyWith(fontSize: 18, color: Theme.of(context).colorScheme.primary)),
                    if (r.schoolAddress?.trim().isNotEmpty ?? false) ...[
                      const SizedBox(height: 3),
                      Text(r.schoolAddress!.trim(), textAlign: TextAlign.center, style: TextStyle(color: muted, fontSize: 13, height: 1.35)),
                    ],
                    const SizedBox(height: 8),
                    Text(
                      t.moneyReceipt.toUpperCase(),
                      style: const TextStyle(color: SchoolColors.goldDeep, fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 1.8),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                decoration: BoxDecoration(border: Border(bottom: BorderSide(color: hairline))),
                child: Column(
                  children: [
                    row(t.receiptNoLabel, r.receiptNo),
                    row(t.paidOn, '${context.date(r.paidAt)}, ${context.time(r.paidAt)}'),
                    row(t.studentName, context.pick(r.studentEn, r.studentBn)),
                    if (r.className != null) row(t.className, r.className!),
                    if (r.rollNumber != null) row(t.roll, r.rollNumber!),
                    if (r.year != null) row(t.academicYear, r.year!),
                    row(t.paymentMethod, r.method.label(t)),
                    if (r.transactionRef != null && r.transactionRef!.isNotEmpty) row(t.transactionId, r.transactionRef!),
                    if (r.receivedBy != null) row(t.receivedBy, r.receivedBy!),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: Column(
                  children: [
                    for (final (i, line) in r.lines.indexed)
                      Container(
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        decoration: BoxDecoration(border: i == 0 ? null : Border(top: BorderSide(color: hairline))),
                        child: Row(
                          children: [
                            Expanded(child: Text(_lineLabel(context, line))),
                            Text(context.money(line.amount), style: const TextStyle(fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              Container(
                color: context.school.wash,
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
                child: Row(
                  children: [
                    Expanded(child: Text(t.total, style: const TextStyle(fontWeight: FontWeight.w700))),
                    Text(
                      context.money(r.amount),
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, decoration: r.cancelled ? TextDecoration.lineThrough : null),
                    ),
                  ],
                ),
              ),
            ],
          ),
          // the stamp: PAID, or CANCELLED for an old cancelled receipt
          Positioned(
            right: 18,
            top: 92,
            child: IgnorePointer(
              child: Transform.rotate(
                angle: -0.24,
                child: Opacity(
                  opacity: 0.8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: stampColor, width: 2.5),
                    ),
                    child: Text(
                      (r.cancelled ? t.cancelled : t.feePaid).toUpperCase(),
                      style: serif.copyWith(color: stampColor, fontSize: 17, letterSpacing: 1.5),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// "Tuition fee · Oct 2026", "Admission fee · 2026", or the fee's own note.
  String _lineLabel(BuildContext context, ReceiptLine line) {
    final name = context.pick(line.feeEn, line.feeBn);
    final month = line.month;
    final year = line.year;
    final detail = month != null && year != null
        ? context.feeMonth(month, year)
        : [line.description, line.feeYear].whereType<String>().where((s) => s.isNotEmpty).join(' · ');
    return detail.isEmpty ? name : '$name · $detail';
  }
}
