import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';

/// One fee of a child (GET /family/fees): what is payable, paid and left, and the receipts
/// that paid it. Money is "1234.50".
class FeeItem {
  FeeItem({
    required this.id,
    this.nameEn,
    this.nameBn,
    this.month,
    this.year,
    this.description,
    this.academicYear,
    required this.status,
    required this.upcoming,
    this.dueDate,
    required this.payable,
    required this.paid,
    required this.due,
    required this.payments,
  });

  final String id;
  final String? nameEn;
  final String? nameBn;

  /// 1-12 for a monthly fee; null for a one-time fee.
  final int? month;
  final int? year;
  final String? description;
  final String? academicYear;

  /// PAID | PARTIAL | UNPAID | WAIVED.
  final String status;

  /// A monthly fee of a month that hasn't started: listed, not owed yet.
  final bool upcoming;

  /// "YYYY-MM-DD", when the school set one.
  final String? dueDate;
  final String payable;
  final String paid;
  final String due;
  final List<FeeReceipt> payments;

  bool get isPaid => status == 'PAID' || status == 'WAIVED';

  factory FeeItem.fromJson(Map<String, dynamic> json) {
    final type = json['feeType'] as Map<String, dynamic>?;
    return FeeItem(
      id: json['id'] as String,
      nameEn: type?['nameEn'] as String?,
      nameBn: type?['nameBn'] as String?,
      month: json['month'] as int?,
      year: json['year'] as int?,
      description: json['description'] as String?,
      academicYear: (json['academicYear'] as Map?)?['name'] as String?,
      status: json['status'] as String,
      upcoming: json['upcoming'] == true,
      dueDate: json['dueDate'] as String?,
      payable: json['payable'] as String,
      paid: json['paid'] as String,
      due: json['due'] as String,
      payments: [for (final p in (json['payments'] as List?) ?? const []) FeeReceipt.fromJson(p as Map<String, dynamic>)],
    );
  }
}

/// A receipt that paid (part of) a fee.
class FeeReceipt {
  FeeReceipt({required this.id, required this.receiptNo, required this.paidAt, required this.amount});

  final String id;
  final String receiptNo;
  final String paidAt;
  final String amount;

  factory FeeReceipt.fromJson(Map<String, dynamic> json) => FeeReceipt(
        id: json['id'] as String,
        receiptNo: json['receiptNo'] as String,
        paidAt: json['paidAt'] as String,
        amount: json['amount'] as String,
      );
}

/// A child's fees this year (and anything owed from before), with the totals.
class FeeLedger {
  FeeLedger({required this.payable, required this.paid, required this.due, required this.fees});

  final String payable;
  final String paid;

  /// Owed now (not counting months still to come).
  final String due;
  final List<FeeItem> fees;

  factory FeeLedger.fromJson(Map<String, dynamic> json) {
    final totals = json['totals'] as Map<String, dynamic>;
    return FeeLedger(
      payable: totals['payable'] as String,
      paid: totals['paid'] as String,
      due: totals['due'] as String,
      fees: [for (final f in json['fees'] as List) FeeItem.fromJson(f as Map<String, dynamic>)],
    );
  }
}

final feeLedgerProvider = FutureProvider.autoDispose.family<FeeLedger, String>((ref, studentId) async {
  final json = await ref.watch(apiClientProvider)!.get<Map<String, dynamic>>('/family/fees', query: {'studentId': studentId});
  return FeeLedger.fromJson(json);
});
