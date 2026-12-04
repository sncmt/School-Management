// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Bengali Bangla (`bn`).
class AppLocalizationsBn extends AppLocalizations {
  AppLocalizationsBn([String locale = 'bn']) : super(locale);

  @override
  String get appTitle => 'SNCMT';

  @override
  String get chooseLanguage => 'আপনার ভাষা বেছে নিন';

  @override
  String get appTagline => 'আপনার স্কুল, হাতের মুঠোয়';

  @override
  String updateAvailable(String version) {
    return 'নতুন সংস্করণ $version এসেছে';
  }

  @override
  String get updateNow => 'আপডেট';

  @override
  String get goodMorning => 'শুভ সকাল';

  @override
  String get goodAfternoon => 'শুভ অপরাহ্ন';

  @override
  String get goodEvening => 'শুভ সন্ধ্যা';

  @override
  String get continueLabel => 'এগিয়ে যান';

  @override
  String get cancel => 'বাতিল';

  @override
  String get save => 'সংরক্ষণ করুন';

  @override
  String get retry => 'আবার চেষ্টা করুন';

  @override
  String get required => 'আবশ্যক';

  @override
  String get networkError =>
      'সার্ভারে পৌঁছানো যাচ্ছে না। ইন্টারনেট সংযোগ দেখুন।';

  @override
  String get somethingWentWrong => 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।';

  @override
  String get errorDetails => 'বিস্তারিত';

  @override
  String appVersion(String version, String build) {
    return 'SNCMT $version (বিল্ড $build)';
  }

  @override
  String get schoolCodeTitle => 'আপনার স্কুল খুঁজুন';

  @override
  String get schoolCodeHelp => 'আপনার স্কুলের দেওয়া স্কুল কোডটি লিখুন।';

  @override
  String get schoolCodeLabel => 'স্কুল কোড';

  @override
  String get schoolCodeExample => 'abc.sncmt.com হলে কোড হবে abc';

  @override
  String get schoolNotFound =>
      'এই কোডে কোনো সক্রিয় স্কুল নেই। কোডটি দেখে আবার চেষ্টা করুন।';

  @override
  String get isThisYourSchool => 'এটি কি আপনার স্কুল?';

  @override
  String get yesContinue => 'হ্যাঁ, এগিয়ে যান';

  @override
  String get noChangeCode => 'না, কোড বদলান';

  @override
  String get loginTitle => 'লগইন';

  @override
  String get mobileNumber => 'মোবাইল নম্বর';

  @override
  String get password => 'পাসওয়ার্ড';

  @override
  String get loginButton => 'লগইন করুন';

  @override
  String get changeSchool => 'স্কুল পরিবর্তন করুন';

  @override
  String get guardian => 'অভিভাবক';

  @override
  String get teacher => 'শিক্ষক';

  @override
  String welcome(String name) {
    return 'স্বাগতম, $name';
  }

  @override
  String get myChildren => 'আমার সন্তান';

  @override
  String get noChildren => 'এই অ্যাকাউন্টে কোনো শিক্ষার্থী যুক্ত নেই।';

  @override
  String classAndRoll(String className, String roll) {
    return 'শ্রেণি $className · রোল $roll';
  }

  @override
  String get teacherComingSoon => 'শিক্ষকের ফিচারগুলো শীঘ্রই আসছে।';

  @override
  String get noRoleTitle => 'এই অ্যাকাউন্টটি ওয়েবসাইটের জন্য';

  @override
  String noRoleBody(String site) {
    return 'অনুগ্রহ করে ব্রাউজারে $site ব্যবহার করুন।';
  }

  @override
  String get today => 'আজ';

  @override
  String get notMarkedYet => 'এখনো হাজিরা নেওয়া হয়নি';

  @override
  String get present => 'উপস্থিত';

  @override
  String get late => 'দেরিতে';

  @override
  String get absent => 'অনুপস্থিত';

  @override
  String get leave => 'ছুটিতে';

  @override
  String get attendance => 'উপস্থিতি';

  @override
  String get thisMonth => 'এই মাস';

  @override
  String daysCount(String count) {
    return '$count দিন';
  }

  @override
  String get seeAll => 'সব দেখুন';

  @override
  String checkedInAt(String time) {
    return '$time-এ প্রবেশ';
  }

  @override
  String attendanceRate(String percent) {
    return 'উপস্থিতি $percent%';
  }

  @override
  String get holiday => 'ছুটির দিন';

  @override
  String get weeklyHoliday => 'সাপ্তাহিক ছুটি';

  @override
  String get noRollCall => 'এই দিন হাজিরা নেওয়া হয়নি';

  @override
  String get feesDue => 'বকেয়া ফি';

  @override
  String get noDues => 'কোনো বকেয়া নেই';

  @override
  String get homeworkDueSoon => 'শীঘ্রই জমা দেওয়ার বাড়ির কাজ';

  @override
  String get noHomework => 'জমা দেওয়ার কোনো বাড়ির কাজ নেই';

  @override
  String dueOn(String date) {
    return 'জমা $date';
  }

  @override
  String get admitCards => 'প্রবেশপত্র';

  @override
  String get upcomingHolidays => 'আসন্ন ছুটি';

  @override
  String get homework => 'বাড়ির কাজ';

  @override
  String get noHomeworkYet => 'এখনো কোনো বাড়ির কাজ নেই';

  @override
  String assignedOn(String date) {
    return 'দেওয়া হয়েছে $date';
  }

  @override
  String fullMarks(String marks) {
    return 'পূর্ণমান $marks';
  }

  @override
  String get teacherCheck => 'শিক্ষকের মূল্যায়ন';

  @override
  String get notCheckedYet => 'এখনো দেখা হয়নি';

  @override
  String get checkDone => 'সম্পন্ন';

  @override
  String get checkLate => 'দেরিতে সম্পন্ন';

  @override
  String get checkNotDone => 'করা হয়নি';

  @override
  String get checkExcused => 'অব্যাহতি';

  @override
  String get attachments => 'সংযুক্তি';

  @override
  String get couldNotOpen => 'ফাইলটি খোলা যায়নি';

  @override
  String get results => 'পরীক্ষার ফলাফল';

  @override
  String get noResults => 'এখনো কোনো ফলাফল প্রকাশিত হয়নি';

  @override
  String publishedOn(String date) {
    return 'প্রকাশিত $date';
  }

  @override
  String gpaValue(String gpa) {
    return 'জিপিএ $gpa';
  }

  @override
  String get passed => 'উত্তীর্ণ';

  @override
  String get failed => 'অনুত্তীর্ণ';

  @override
  String failedSubjects(String count) {
    return '$countটি বিষয়ে অনুত্তীর্ণ';
  }

  @override
  String get totalMarks => 'মোট নম্বর';

  @override
  String get sectionPosition => 'শাখায় অবস্থান';

  @override
  String get classPosition => 'শ্রেণিতে অবস্থান';

  @override
  String positionOf(String position, String total) {
    return '$total জনের মধ্যে $position';
  }

  @override
  String get examAttendance => 'উপস্থিতি';

  @override
  String daysPresent(String present, String days) {
    return '$days দিনের মধ্যে $present দিন';
  }

  @override
  String get subjectResults => 'বিষয়ভিত্তিক ফলাফল';

  @override
  String get optionalSubject => '৪র্থ বিষয়';

  @override
  String get notCounted => 'গণনা হয়নি';

  @override
  String get classRoutine => 'ক্লাস রুটিন';

  @override
  String get noRoutine => 'এ বছরের ক্লাস রুটিন এখনো দেওয়া হয়নি';

  @override
  String get breakTime => 'বিরতি';

  @override
  String get noClass => 'ক্লাস নেই';

  @override
  String get holidaysThisMonth => 'এই মাসের ছুটি';

  @override
  String get admitCard => 'প্রবেশপত্র';

  @override
  String get studentName => 'শিক্ষার্থী';

  @override
  String get className => 'শ্রেণি';

  @override
  String get groupName => 'বিভাগ';

  @override
  String get roll => 'রোল';

  @override
  String get examDates => 'পরীক্ষার তারিখ';

  @override
  String get seat => 'আসন';

  @override
  String roomSeat(String room, String seat) {
    return 'কক্ষ $room · আসন $seat';
  }

  @override
  String get examRules => 'পরীক্ষার নিয়মাবলি';

  @override
  String get payOnline => 'অনলাইনে পরিশোধ করুন';

  @override
  String get payFees => 'ফি পরিশোধ';

  @override
  String get chooseFees => 'এখন কোনগুলো পরিশোধ করবেন বেছে নিন';

  @override
  String get feesLabel => 'ফি';

  @override
  String onlineCharge(String percent) {
    return 'অনলাইন চার্জ ($percent%)';
  }

  @override
  String payAmount(String amount) {
    return '$amount পরিশোধ করুন';
  }

  @override
  String get minimumOnline => 'অনলাইনে কমপক্ষে ৳১০ পরিশোধ করতে হবে';

  @override
  String get nothingToPayOnline => 'এখন অনলাইনে পরিশোধযোগ্য কোনো ফি নেই';

  @override
  String get securedBySslcommerz =>
      'SSLCommerz-এর মাধ্যমে নিরাপদ পরিশোধ: বিকাশ, নগদ, কার্ড ও ব্যাংক';

  @override
  String get leavePayment => 'পরিশোধের পাতা ছেড়ে যাবেন?';

  @override
  String get leavePaymentBody => 'আপনি আগেই পরিশোধ করে থাকলে তা ঠিকই জমা হবে।';

  @override
  String get leavePage => 'ছেড়ে যান';

  @override
  String get stay => 'থাকুন';

  @override
  String get checkingPayment => 'আপনার পরিশোধ যাচাই হচ্ছে…';

  @override
  String get paymentSuccess => 'পরিশোধ সফল হয়েছে';

  @override
  String get paymentFailed => 'পরিশোধ ব্যর্থ হয়েছে';

  @override
  String get paymentNotCompleted => 'পরিশোধ সম্পন্ন হয়নি';

  @override
  String get paymentPending => 'পরিশোধটি এখনো যাচাই হচ্ছে';

  @override
  String get paymentPendingBody =>
      'SSLCommerz নিশ্চিত করলেই এটি পরিশোধের ইতিহাসে দেখা যাবে।';

  @override
  String paidButRefund(String amount) {
    return 'এই ফি আগেই পরিশোধ করা হয়েছিল। স্কুল $amount ফেরত দেবে।';
  }

  @override
  String get viewReceipt => 'রসিদ দেখুন';

  @override
  String get checkAgain => 'আবার দেখুন';

  @override
  String get done => 'ঠিক আছে';

  @override
  String get paymentHistory => 'পরিশোধের ইতিহাস';

  @override
  String get noPayments => 'এখনো কোনো পরিশোধ নেই';

  @override
  String get moneyReceipt => 'মানি রসিদ';

  @override
  String receiptNo(String no) {
    return 'রসিদ নং $no';
  }

  @override
  String get receiptNoLabel => 'রসিদ নং';

  @override
  String get paidOn => 'পরিশোধের তারিখ';

  @override
  String get academicYear => 'শিক্ষাবর্ষ';

  @override
  String get paymentMethod => 'পরিশোধের মাধ্যম';

  @override
  String get methodCash => 'নগদ';

  @override
  String get methodMobileBanking => 'মোবাইল ব্যাংকিং';

  @override
  String get methodOnline => 'অনলাইন';

  @override
  String get transactionId => 'লেনদেন নং';

  @override
  String get receivedBy => 'গ্রহণকারী';

  @override
  String get total => 'মোট';

  @override
  String get cancelled => 'বাতিল';

  @override
  String get weeklyRoutine => 'সাপ্তাহিক রুটিন';

  @override
  String get takeAttendance => 'হাজিরা';

  @override
  String get noClassesToday => 'আজ কোনো ক্লাস নেই';

  @override
  String get todaysClasses => 'আজকের ক্লাস';

  @override
  String classesToday(String count) {
    return 'আজ $countটি ক্লাস';
  }

  @override
  String get substituteClass => 'বদলি ক্লাস';

  @override
  String coveredBy(String name) {
    return 'নিচ্ছেন $name';
  }

  @override
  String get notHeld => 'হচ্ছে না';

  @override
  String get attendanceSaved => 'হাজিরা সংরক্ষণ হয়েছে';

  @override
  String get attendanceAlreadyTaken =>
      'আজকের হাজিরা নেওয়া হয়েছে: পরিবর্তন করলে তা হালনাগাদ হবে';

  @override
  String get presentShort => 'উ';

  @override
  String get lateShort => 'দে';

  @override
  String get absentShort => 'অ';

  @override
  String get leaveShort => 'ছু';

  @override
  String get giveHomework => 'বাড়ির কাজ দিন';

  @override
  String get noSubjectsToTeach =>
      'এ বছর বাড়ির কাজ দেওয়ার মতো কোনো বিষয় আপনার নেই';

  @override
  String get subjectLabel => 'বিষয়';

  @override
  String get sectionsLabel => 'শাখা';

  @override
  String get chooseSection => 'অন্তত একটি শাখা বেছে নিন';

  @override
  String get titleLabel => 'শিরোনাম';

  @override
  String get instructionsOptional => 'কী করতে হবে (ঐচ্ছিক)';

  @override
  String get dueDateLabel => 'জমার তারিখ';

  @override
  String get fullMarksOptional => 'পূর্ণমান (ঐচ্ছিক)';

  @override
  String get invalidNumber => '১ থেকে ১০০০ এর মধ্যে একটি সংখ্যা লিখুন';

  @override
  String get photo => 'ছবি';

  @override
  String get addPhoto => 'ছবি যোগ করুন';

  @override
  String get camera => 'ক্যামেরা';

  @override
  String get gallery => 'গ্যালারি';

  @override
  String get homeworkGiven => 'বাড়ির কাজ দেওয়া হয়েছে';

  @override
  String studentsCount(String count) {
    return 'শিক্ষার্থী ($count)';
  }

  @override
  String get markAllDone => 'বাকিরা করেছে';

  @override
  String get marksShort => 'নম্বর';

  @override
  String marksUpTo(String full) {
    return 'নম্বর সর্বোচ্চ $full হতে পারে';
  }

  @override
  String get checksSaved => 'সংরক্ষণ হয়েছে';

  @override
  String get deleteHomework => 'বাড়ির কাজ মুছুন';

  @override
  String get deleteHomeworkConfirm =>
      'এই বাড়ির কাজ ও এর মূল্যায়ন মুছে ফেলবেন?';

  @override
  String get delete => 'মুছুন';

  @override
  String get examMarks => 'পরীক্ষার নম্বর';

  @override
  String get noMarkSheets =>
      'এখন নম্বর দেওয়ার কিছু নেই। স্কুল আপনার শ্রেণির নম্বর দেওয়া চালু করলে এখানে দেখাবে।';

  @override
  String opensOn(String date) {
    return '$date থেকে';
  }

  @override
  String fullAndPass(String full, String pass) {
    return 'পূর্ণমান $full · পাস $pass';
  }

  @override
  String enteredCount(String entered, String total) {
    return '$total জনের মধ্যে $entered জনের নম্বর দেওয়া হয়েছে';
  }

  @override
  String fillAllParts(String name) {
    return '$name: সব অংশের নম্বর দিন, অথবা সবগুলো ফাঁকা রাখুন';
  }

  @override
  String marksOutOfRange(String name, String full) {
    return '$name: নম্বর ০ থেকে $full এর মধ্যে হতে হবে';
  }

  @override
  String get marksSaved => 'নম্বর সংরক্ষণ হয়েছে';

  @override
  String get notices => 'নোটিশ';

  @override
  String get noNotices => 'কোনো নোটিশ নেই';

  @override
  String get categoryGeneral => 'সাধারণ';

  @override
  String get categoryExam => 'পরীক্ষা';

  @override
  String get categoryHoliday => 'ছুটি';

  @override
  String get categoryFees => 'ফি';

  @override
  String get categoryEvent => 'অনুষ্ঠান';

  @override
  String get categoryUrgent => 'জরুরি';

  @override
  String get settings => 'সেটিংস';

  @override
  String get language => 'ভাষা';

  @override
  String get changePassword => 'পাসওয়ার্ড পরিবর্তন';

  @override
  String get currentPassword => 'বর্তমান পাসওয়ার্ড';

  @override
  String get newPassword => 'নতুন পাসওয়ার্ড';

  @override
  String get confirmPassword => 'নতুন পাসওয়ার্ড আবার লিখুন';

  @override
  String get passwordTooShort => 'কমপক্ষে ৮ অক্ষর';

  @override
  String get passwordsDontMatch => 'পাসওয়ার্ড মেলেনি';

  @override
  String get passwordChanged => 'পাসওয়ার্ড পরিবর্তন হয়েছে';

  @override
  String get logout => 'লগআউট';

  @override
  String get logoutConfirm => 'এই ফোন থেকে লগআউট করবেন?';

  @override
  String get navHome => 'হোম';

  @override
  String get navMessages => 'বার্তা';

  @override
  String get navNotices => 'নোটিশ';

  @override
  String get navProfile => 'প্রোফাইল';

  @override
  String get messages => 'বার্তা';

  @override
  String get markAllRead => 'সব পড়া হয়েছে';

  @override
  String get noMessages => 'এখনো কোনো বার্তা নেই।';

  @override
  String get noUnreadMessages => 'সব বার্তা পড়া হয়ে গেছে।';

  @override
  String get allMessages => 'সব';

  @override
  String get unreadMessages => 'অপঠিত';

  @override
  String get justNow => 'এইমাত্র';

  @override
  String minutesAgo(String n) {
    return '$n মিনিট আগে';
  }

  @override
  String hoursAgo(String n) {
    return '$n ঘণ্টা আগে';
  }

  @override
  String get yesterday => 'গতকাল';

  @override
  String get msgAdmittedTitle => 'ভর্তি সম্পন্ন';

  @override
  String msgAdmittedBody(String student, String place, String year, String no) {
    return '$student $year শিক্ষাবর্ষে $place শ্রেণিতে ভর্তি হয়েছে। ভর্তি নম্বর: $no।';
  }

  @override
  String get msgPaymentReceivedTitle => 'ফি জমা হয়েছে';

  @override
  String msgPaymentReceivedBody(String amount, String student, String receipt) {
    return '$student-এর $amount জমা হয়েছে। রসিদ নম্বর: $receipt।';
  }

  @override
  String get msgPaymentCancelledTitle => 'জমা বাতিল';

  @override
  String msgPaymentCancelledBody(
    String amount,
    String student,
    String receipt,
  ) {
    return '$student-এর $amount জমা (রসিদ $receipt) বাতিল করা হয়েছে।';
  }

  @override
  String get msgPresentTitle => 'উপস্থিত';

  @override
  String msgPresentBody(String student, String date) {
    return '$student $date তারিখে স্কুলে উপস্থিত ছিল।';
  }

  @override
  String get msgAbsentTitle => 'অনুপস্থিত';

  @override
  String msgAbsentBody(String student, String date) {
    return '$student $date তারিখে অনুপস্থিত ছিল।';
  }

  @override
  String get msgLateTitle => 'দেরিতে উপস্থিত';

  @override
  String msgLateBody(String student, String date) {
    return '$student $date তারিখে দেরিতে এসেছে।';
  }

  @override
  String get msgResultTitle => 'ফলাফল প্রকাশিত';

  @override
  String msgResultBody(String student, String exam) {
    return '$student-এর $exam-এর ফলাফল প্রকাশিত হয়েছে।';
  }

  @override
  String get msgAdmitCardTitle => 'প্রবেশপত্র প্রস্তুত';

  @override
  String msgAdmitCardBody(String student, String exam) {
    return '$student-এর $exam-এর প্রবেশপত্র এখন দেখা যাবে।';
  }

  @override
  String get msgFeeDueTitle => 'ফি বকেয়া';

  @override
  String msgFeeDueBodyOne(String student, String amount) {
    return '$student-এর $amount ফি বকেয়া আছে (১টি ফি)। অনুগ্রহ করে স্কুল অফিসে জমা দিন।';
  }

  @override
  String msgFeeDueBody(String student, String amount, String fees) {
    return '$student-এর $amount ফি বকেয়া আছে ($feesটি ফি)। অনুগ্রহ করে স্কুল অফিসে জমা দিন।';
  }

  @override
  String get msgPromotedTitle => 'পরের শ্রেণিতে উত্তীর্ণ';

  @override
  String msgPromotedBody(String student, String place, String year) {
    return '$student $year শিক্ষাবর্ষে $place শ্রেণিতে উত্তীর্ণ হয়েছে।';
  }

  @override
  String get msgGraduatedTitle => 'স্কুল শিক্ষা সম্পন্ন';

  @override
  String msgGraduatedBody(String student, String className) {
    return 'অভিনন্দন! $student $className শ্রেণি সম্পন্ন করে উত্তীর্ণ হয়েছে।';
  }

  @override
  String get classTeacher => 'শ্রেণি শিক্ষক';

  @override
  String get noRollCallSections => 'হাজিরা নেওয়ার মতো কোনো সেকশন নেই';

  @override
  String get latestMessages => 'সাম্প্রতিক বার্তা';

  @override
  String get noneShort => 'নেই';

  @override
  String get homeworkDue => 'বাকি হোমওয়ার্ক';

  @override
  String get classNow => 'এখন';

  @override
  String get classNext => 'পরের ক্লাস';

  @override
  String get classDone => 'শেষ';

  @override
  String get fees => 'ফি';

  @override
  String rollNo(String roll) {
    return 'রোল $roll';
  }

  @override
  String attendanceOfMonth(String month) {
    return 'হাজিরা · $month';
  }

  @override
  String feesDueCount(String count) {
    return 'বকেয়া ফি · $countটি';
  }

  @override
  String get seeAllFees => 'পরিশোধিত ও বকেয়া ফি দেখুন';

  @override
  String get thisYear => 'এই বছর';

  @override
  String get feePaid => 'পরিশোধিত';

  @override
  String get feeUnpaid => 'বকেয়া';

  @override
  String get all => 'সব';

  @override
  String get noFees => 'এখনো কোনো ফি নেই';

  @override
  String get feeWaived => 'মওকুফ';

  @override
  String get feeUpcoming => 'এখনো দেয় নয়';

  @override
  String get feePartlyPaid => 'আংশিক পরিশোধিত';

  @override
  String feePaidOn(String date, String receipt) {
    return 'পরিশোধ $date · রসিদ $receipt';
  }

  @override
  String feePartNote(String paid, String left) {
    return '$paid পরিশোধিত · $left বাকি';
  }

  @override
  String feeDueOn(String date) {
    return 'শেষ তারিখ $date';
  }

  @override
  String get dueToday => 'আজ জমা';

  @override
  String get dueTomorrow => 'কাল জমা';

  @override
  String dueInDays(String days) {
    return '$days দিন পর জমা';
  }

  @override
  String get instructions => 'নির্দেশনা';

  @override
  String get labelDue => 'জমার তারিখ';

  @override
  String get labelGiven => 'দেওয়া হয়েছে';

  @override
  String get labelFullMarks => 'পূর্ণমান';

  @override
  String get gpaLabel => 'জিপিএ';

  @override
  String gradeValue(String grade) {
    return 'গ্রেড $grade';
  }

  @override
  String marksOf(String got, String full) {
    return '$full-এর মধ্যে $got নম্বর';
  }

  @override
  String get subjectHeading => 'বিষয়';

  @override
  String get marksHeading => 'নম্বর';

  @override
  String get gradeHeading => 'গ্রেড';

  @override
  String get paidThisYear => 'এ বছর পরিশোধিত';

  @override
  String get stillDue => 'এখনো বকেয়া';

  @override
  String get saveReceipt => 'রসিদ সেভ করুন';

  @override
  String get receiptSaved => 'রসিদ ছবি হিসেবে সেভ হয়েছে';

  @override
  String get receiptSaveDenied => 'রসিদ রাখতে অ্যাপকে ছবি সেভ করার অনুমতি দিন';

  @override
  String get receiptSaveFailed => 'রসিদ সেভ করা যায়নি। আবার চেষ্টা করুন।';

  @override
  String get receiptCancelledBySchool => 'এই রসিদটি স্কুল বাতিল করেছে।';

  @override
  String get receiptComputerMade =>
      'কম্পিউটারে তৈরি রসিদ; স্বাক্ষরের প্রয়োজন নেই।';

  @override
  String classesAWeek(String count) {
    return 'সপ্তাহে $countটি ক্লাস';
  }

  @override
  String get yourClass => 'আপনার শ্রেণি';

  @override
  String get yourClasses => 'আপনার ক্লাসগুলো';

  @override
  String get otherClasses => 'আপনার অন্য ক্লাসগুলো';

  @override
  String rollCallOn(String date) {
    return 'হাজিরা · $date';
  }

  @override
  String get chooseDay => 'দিন বেছে নিন';

  @override
  String get everyoneStartsPresent =>
      'শুরুতে সবাই উপস্থিত। অনুপস্থিত হলে A, দেরিতে এলে L চাপুন।';

  @override
  String get saveAttendance => 'হাজিরা সেভ করুন';

  @override
  String get givenByYou => 'আপনার দেওয়া';

  @override
  String notCheckedCount(String count) {
    return '$count জন দেখা বাকি';
  }

  @override
  String get sheetsYouEnter => 'যেসব শিটে আপনি নম্বর দেন';

  @override
  String get enteredLabel => 'দেওয়া হয়েছে';

  @override
  String countOf(String count, String total) {
    return '$total-এর মধ্যে $count';
  }

  @override
  String get saveMarks => 'নম্বর সেভ করুন';

  @override
  String get marksHint => 'পাস নম্বরের কম হলে মোট লাল দেখাবে।';

  @override
  String get school => 'স্কুল';

  @override
  String get appName => 'SNCMT অ্যাপ';

  @override
  String get passwordLogsOutOthers =>
      'পাসওয়ার্ড বদলালে অন্য ফোন ও কম্পিউটার থেকে লগআউট হয়ে যাবে।';

  @override
  String get forgotPasswordAskSchool =>
      'পাসওয়ার্ড ভুলে গেছেন? স্কুল অফিস নতুন করে দিতে পারবে।';

  @override
  String get fieldName => 'নাম';

  @override
  String get fieldSection => 'শাখা';

  @override
  String get attendanceThisMonth => 'এ মাসের হাজিরা';

  @override
  String get feesDueLower => 'বকেয়া ফি';

  @override
  String get homeworkToDo => 'বাকি হোমওয়ার্ক';

  @override
  String get comingUp => 'সামনে যা আছে';

  @override
  String get pay => 'পরিশোধ';

  @override
  String feesDueAmount(String amount) {
    return 'বকেয়া ফি $amount';
  }

  @override
  String feesCountLine(String count) {
    return '$countটি ফি';
  }

  @override
  String get admitCardIsReady => 'প্রবেশপত্র প্রস্তুত';

  @override
  String onNowPeriod(String n) {
    return 'এখন চলছে, $n নম্বর পিরিয়ড';
  }

  @override
  String nextAt(String time) {
    return 'পরের ক্লাস $time-এ';
  }

  @override
  String get dayDone => 'আজ আর ক্লাস নেই';

  @override
  String minutesLeft(String n) {
    return 'আর $n মিনিট';
  }

  @override
  String get yourOwnClass => 'আপনার নিজের শ্রেণি';

  @override
  String get takeAttendanceButton => 'হাজিরা নিন';

  @override
  String get yourDay => 'আপনার দিন';

  @override
  String get weekLink => 'সপ্তাহ';

  @override
  String get routineShort => 'রুটিন';

  @override
  String forTeacher(String name) {
    return '$name-এর বদলে';
  }
}
