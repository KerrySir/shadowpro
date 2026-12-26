/* ShadowPro UI strings: English, 简体中文, Tiếng Việt, Bahasa Indonesia. */
(function () {
  'use strict';

  var DICT = {
    en: {
      tagline: 'Shadow every sentence.',
      langLabel: 'Language',
      homeEyebrow: 'Sentence-by-sentence shadowing',
      hero: 'Paste a YouTube link, shadow every sentence',
      lede: 'The video pauses after each line. You repeat it, record yourself, and compare with the original voice.',
      urlLabel: 'YouTube link',
      urlPlaceholder: 'https://www.youtube.com/watch?v=…',
      paste: 'Paste',
      start: 'Start shadowing',
      sampleCta: 'Or open the sample lesson (no video needed)',
      step1Title: 'Paste a link',
      step1Body: 'watch, shorts and youtu.be links all work. The video stays on YouTube.',
      step2Title: 'Play one line at a time',
      step2Body: 'The player stops at the end of every sentence, so you can repeat it without chasing the pause button.',
      step3Title: 'Record and compare',
      step3Body: 'Record up to 30 seconds, then switch between your voice and the original line.',
      fallbackTitle: 'Where the subtitles come from',
      sourceAutoShort: 'Auto',
      fallbackAuto: "We try YouTube's public caption endpoints first. Browsers block most of these requests, so failure is normal.",
      sourcePasteShort: 'Paste',
      fallbackPaste: 'Paste an SRT, VTT or plain text file — one line per sentence — and it is parsed in your browser.',
      sourceSampleShort: 'Sample',
      fallbackSample: 'A built-in 24-line lesson is always available, so the practice flow never dead-ends.',
      back: 'Back',
      importTitle: 'Add subtitles manually',
      importReason: 'Automatic captions could not be loaded. This is expected: YouTube blocks most cross-origin caption requests, and many videos have no public captions at all.',
      importLabel: 'Subtitles',
      importPlaceholder: 'Paste SRT, VTT or one sentence per line…',
      importHint: "Accepts SRT, VTT, YouTube's XML export, or one sentence per line. Plain text gets estimated timings.",
      usePasted: 'Use these subtitles',
      useSample: 'Use the sample lesson',
      videoLabel: 'YouTube video',
      finish: 'Finish',
      playerLoading: 'Loading the YouTube player…',
      sourceGroup: 'Subtitle source',
      sourceAuto: 'Auto',
      sourcePaste: 'Paste',
      sourceSample: 'Sample',
      prev: 'Previous',
      playSentence: 'Play this line',
      loop: 'Loop',
      next: 'Next',
      speed: 'Speed',
      recReady: 'Ready to record',
      micRequest: 'Requesting microphone…',
      record: 'Record',
      reRecord: 'Re-record',
      errVideoLink: 'That is a video link, not subtitles. Paste an SRT/VTT subtitle file, or switch to the sample lesson.',
      noTimeline: 'These subtitles have no timeline, so lines cannot be located. Paste an SRT/VTT with timestamps, or use the sample.',
      sizeLabel: 'Sentence length',
      sizeShort: 'Short',
      sizeStandard: 'Standard',
      sizeLong: 'Long',
      translateShow: 'Show translation',
      translateHide: 'Hide translation',
      noTranslation: 'No translation yet',
      myRecording: 'My recording',
      currentLine: 'Current line',
      playing: 'Playing…',
      deleteRecording: 'Delete',
      playMine: 'My recording',
      playOriginal: 'Original',
      recHint: 'Up to 30 seconds per line. Re-recording replaces the previous take.',
      doneTitle: 'Session finished',
      doneLede: 'Here is what you did in this session. Nothing is uploaded anywhere — the numbers come from this browser only.',
      doneSentences: 'Lines practised',
      doneRecordings: 'Recordings made',
      doneTime: 'Time on task',
      restart: 'Start again',
      doneHint: 'Progress is stored in this browser per video, so reopening the same link resumes where you stopped.',
      disclaimerTitle: 'Before you start / 使用前必读',
      invalidUrl: 'That does not look like a YouTube link. Use a watch, shorts or youtu.be URL.',
      emptyUrl: 'Paste a YouTube link first.',
      autoTrying: 'Trying to load captions automatically…',
      autoFailed: 'Automatic captions unavailable.',
      statusSample: 'Sample lesson',
      statusManual: 'Pasted subtitles',
      playerUnavailable: 'The YouTube player could not load. Check that YouTube is reachable, then reload. Subtitles and recording still work.',
      sampleMode: 'Sample mode: no video is loaded, so there is no original audio to compare with.',
      micDenied: 'Microphone access was blocked. Allow it in your browser settings, then try again.',
      micMissing: 'No microphone was found on this device.',
      micUnsupported: 'This browser cannot record audio here. Try Chrome or Safari over https or localhost.',
      recording: 'Recording…',
      recordStop: 'Stop',
      recorded: 'Recording saved',
      recTooLong: 'Stopped at 30 seconds.',
      playMineMissing: 'Record this line first.',
      subsEmpty: 'Paste some subtitles first.',
      subsParseFailed: 'No usable lines were found in that text.',
      noCues: 'No subtitles loaded yet.'
    },

    zh: {
      tagline: '逐句跟读，一句一句来。',
      langLabel: '语言',
      homeEyebrow: '逐句影子跟读',
      hero: '粘贴 YouTube 链接，逐句跟读',
      lede: '播放器会在每句结束时自动暂停。你重复一遍，录下来，再和原声对比。',
      urlLabel: 'YouTube 链接',
      urlPlaceholder: 'https://www.youtube.com/watch?v=…',
      paste: '粘贴',
      start: '开始跟读',
      sampleCta: '或者先用内置示例练一遍（不需要视频）',
      step1Title: '粘贴链接',
      step1Body: 'watch、shorts、youtu.be 链接都可以。视频始终在 YouTube 上播放。',
      step2Title: '一句一句播放',
      step2Body: '每到句尾自动暂停，你不用一边听一边找暂停键。',
      step3Title: '录音并对比',
      step3Body: '每句最多录 30 秒，然后在你自己的声音和原声之间来回切换。',
      fallbackTitle: '字幕从哪来',
      sourceAutoShort: '自动',
      fallbackAuto: '先尝试 YouTube 的公开字幕接口。浏览器会拦截大部分这类请求，所以失败是常态。',
      sourcePasteShort: '粘贴',
      fallbackPaste: '粘贴 SRT、VTT 或纯文本（每行一句），全部在你的浏览器里解析。',
      sourceSampleShort: '示例',
      fallbackSample: '内置 24 句示例随时可用，练习流程不会卡死。',
      back: '返回',
      importTitle: '手动添加字幕',
      importReason: '自动字幕没能加载。这是正常的：YouTube 会拦截大部分跨域字幕请求，而且很多视频本身没有公开字幕。',
      importLabel: '字幕内容',
      importPlaceholder: '粘贴 SRT、VTT，或每行一句的纯文本…',
      importHint: '支持 SRT、VTT、YouTube 的 XML 导出，或每行一句。纯文本会自动估算时间轴。',
      usePasted: '使用这段字幕',
      useSample: '使用内置示例',
      videoLabel: 'YouTube 视频',
      finish: '结束本次',
      playerLoading: '正在加载 YouTube 播放器…',
      sourceGroup: '字幕来源',
      sourceAuto: '自动',
      sourcePaste: '粘贴',
      sourceSample: '示例',
      prev: '上一句',
      playSentence: '播放本句',
      loop: '循环',
      next: '下一句',
      speed: '速度',
      recReady: '可以开始录音',
      micRequest: '正在请求麦克风…',
      record: '录音',
      reRecord: '重录',
      errVideoLink: '这是视频链接，不是字幕。请粘贴 SRT/VTT 字幕文本，或改用示例。',
      noTimeline: '这批字幕没有时间轴，无法定位到句子。请粘贴带时间轴的 SRT/VTT，或使用示例。',
      sizeLabel: '句子长度',
      sizeShort: '短',
      sizeStandard: '标准',
      sizeLong: '长',
      translateShow: '显示翻译',
      translateHide: '隐藏翻译',
      noTranslation: '暂无译文',
      myRecording: '我的录音',
      currentLine: '当前句',
      playing: '播放中…',
      deleteRecording: '删除',
      playMine: '我的录音',
      playOriginal: '原声',
      recHint: '每句最长 30 秒，重新录音会覆盖上一次。',
      doneTitle: '本次练习结束',
      doneLede: '下面是你这次练习的数据。所有内容都没有上传，数字只来自这个浏览器。',
      doneSentences: '已练句数',
      doneRecordings: '录音次数',
      doneTime: '练习时长',
      restart: '再来一次',
      doneHint: '进度按视频保存在本浏览器，重新打开同一个链接会接着上次的位置。',
      disclaimerTitle: '使用前必读 / Before you start',
      invalidUrl: '这不像是一个 YouTube 链接。请使用 watch、shorts 或 youtu.be 链接。',
      emptyUrl: '请先粘贴 YouTube 链接。',
      autoTrying: '正在尝试自动获取字幕…',
      autoFailed: '自动字幕不可用。',
      statusSample: '示例字幕',
      statusManual: '已粘贴字幕',
      playerUnavailable: 'YouTube 播放器未能加载。请确认网络可以访问 YouTube，然后刷新页面。字幕与录音功能仍然可用。',
      sampleMode: '示例模式：没有加载视频，因此没有原声可以对比。',
      micDenied: '麦克风权限被拒绝。请在浏览器设置里允许麦克风后重试。',
      micMissing: '没有找到麦克风设备。',
      micUnsupported: '当前浏览器无法录音。请通过 https 或 localhost 使用 Chrome 或 Safari。',
      recording: '正在录音…',
      recordStop: '停止',
      recorded: '录音已保存',
      recTooLong: '已到 30 秒自动停止。',
      playMineMissing: '先录这一句。',
      subsEmpty: '请先粘贴字幕内容。',
      subsParseFailed: '没有从这段内容里解析出可用句子。',
      noCues: '还没有加载字幕。'
    },

    vi: {
      tagline: 'Shadow từng câu.',
      langLabel: 'Ngôn ngữ',
      homeEyebrow: 'Luyện shadow từng câu',
      hero: 'Dán liên kết YouTube, shadow từng câu',
      lede: 'Video tạm dừng sau mỗi câu. Bạn nhắc lại, ghi âm và so sánh với giọng gốc.',
      urlLabel: 'Liên kết YouTube',
      urlPlaceholder: 'https://www.youtube.com/watch?v=…',
      paste: 'Dán',
      start: 'Bắt đầu shadow',
      sampleCta: 'Hoặc mở bài mẫu (không cần video)',
      step1Title: 'Dán liên kết',
      step1Body: 'Liên kết watch, shorts và youtu.be đều dùng được. Video vẫn phát trên YouTube.',
      step2Title: 'Phát từng câu',
      step2Body: 'Trình phát dừng ở cuối mỗi câu để bạn nhắc lại mà không phải bấm tạm dừng.',
      step3Title: 'Ghi âm và so sánh',
      step3Body: 'Ghi tối đa 30 giây, sau đó chuyển qua lại giữa giọng bạn và câu gốc.',
      fallbackTitle: 'Phụ đề được lấy từ đâu',
      sourceAutoShort: 'Tự động',
      fallbackAuto: 'Chúng tôi thử lấy phụ đề công khai của YouTube trước. Trình duyệt thường chặn các yêu cầu này, nên lỗi là bình thường.',
      sourcePasteShort: 'Dán',
      fallbackPaste: 'Dán tệp SRT, VTT hoặc văn bản mỗi dòng một câu — nội dung được xử lý ngay trong trình duyệt.',
      sourceSampleShort: 'Mẫu',
      fallbackSample: 'Bài mẫu 24 câu luôn có sẵn, nên luồng luyện tập không bao giờ bị kẹt.',
      back: 'Quay lại',
      importTitle: 'Thêm phụ đề thủ công',
      importReason: 'Không tải được phụ đề tự động. Điều này là bình thường: YouTube chặn phần lớn yêu cầu phụ đề khác nguồn, và nhiều video không có phụ đề công khai.',
      importLabel: 'Phụ đề',
      importPlaceholder: 'Dán SRT, VTT hoặc mỗi dòng một câu…',
      importHint: 'Hỗ trợ SRT, VTT, tệp XML của YouTube, hoặc mỗi dòng một câu. Văn bản thuần sẽ được ước lượng thời gian.',
      usePasted: 'Dùng phụ đề này',
      useSample: 'Dùng bài mẫu',
      videoLabel: 'Video YouTube',
      finish: 'Kết thúc',
      playerLoading: 'Đang tải trình phát YouTube…',
      sourceGroup: 'Nguồn phụ đề',
      sourceAuto: 'Tự động',
      sourcePaste: 'Dán',
      sourceSample: 'Mẫu',
      prev: 'Câu trước',
      playSentence: 'Phát câu này',
      loop: 'Lặp lại',
      next: 'Câu tiếp',
      speed: 'Tốc độ',
      recReady: 'Sẵn sàng ghi âm',
      micRequest: 'Đang yêu cầu quyền micro…',
      record: 'Ghi âm',
      reRecord: 'Ghi lại',
      errVideoLink: 'Đây là liên kết video, không phải phụ đề. Hãy dán tệp phụ đề SRT/VTT, hoặc dùng bài mẫu.',
      noTimeline: 'Phụ đề này không có mốc thời gian nên không thể định vị từng câu. Hãy dán SRT/VTT có thời gian, hoặc dùng bài mẫu.',
      sizeLabel: 'Độ dài câu',
      sizeShort: 'Ngắn',
      sizeStandard: 'Tiêu chuẩn',
      sizeLong: 'Dài',
      translateShow: 'Hiện bản dịch',
      translateHide: 'Ẩn bản dịch',
      noTranslation: 'Chưa có bản dịch',
      myRecording: 'Bản ghi của tôi',
      currentLine: 'Câu hiện tại',
      playing: 'Đang phát…',
      deleteRecording: 'Xóa',
      playMine: 'Bản ghi của tôi',
      playOriginal: 'Bản gốc',
      recHint: 'Tối đa 30 giây mỗi câu. Ghi lại sẽ thay bản trước.',
      doneTitle: 'Đã kết thúc phiên',
      doneLede: 'Đây là những gì bạn đã làm trong phiên này. Không có dữ liệu nào được tải lên — số liệu chỉ đến từ trình duyệt này.',
      doneSentences: 'Số câu đã luyện',
      doneRecordings: 'Số bản ghi âm',
      doneTime: 'Thời gian',
      restart: 'Bắt đầu lại',
      doneHint: 'Tiến độ được lưu trong trình duyệt này theo từng video, nên mở lại cùng liên kết sẽ tiếp tục từ chỗ bạn dừng.',
      disclaimerTitle: 'Trước khi bắt đầu / 使用前必读',
      invalidUrl: 'Đây không giống liên kết YouTube. Hãy dùng liên kết watch, shorts hoặc youtu.be.',
      emptyUrl: 'Hãy dán liên kết YouTube trước.',
      autoTrying: 'Đang thử tải phụ đề tự động…',
      autoFailed: 'Không có phụ đề tự động.',
      statusSample: 'Bài mẫu',
      statusManual: 'Phụ đề đã dán',
      playerUnavailable: 'Không tải được trình phát YouTube. Kiểm tra kết nối tới YouTube rồi tải lại trang. Phụ đề và ghi âm vẫn dùng được.',
      sampleMode: 'Chế độ mẫu: không có video nên không có âm thanh gốc để so sánh.',
      micDenied: 'Quyền micro bị chặn. Hãy cho phép trong cài đặt trình duyệt rồi thử lại.',
      micMissing: 'Không tìm thấy micro trên thiết bị này.',
      micUnsupported: 'Trình duyệt này không ghi âm được ở đây. Hãy dùng Chrome hoặc Safari qua https hoặc localhost.',
      recording: 'Đang ghi…',
      recordStop: 'Dừng',
      recorded: 'Đã lưu bản ghi',
      recTooLong: 'Đã dừng ở 30 giây.',
      playMineMissing: 'Hãy ghi âm câu này trước.',
      subsEmpty: 'Hãy dán phụ đề trước.',
      subsParseFailed: 'Không tìm thấy câu nào dùng được trong nội dung đó.',
      noCues: 'Chưa có phụ đề.'
    },

    id: {
      tagline: 'Shadow setiap kalimat.',
      langLabel: 'Bahasa',
      homeEyebrow: 'Latihan shadowing per kalimat',
      hero: 'Tempel tautan YouTube, shadow setiap kalimat',
      lede: 'Video berhenti setelah setiap baris. Anda mengulanginya, merekam suara, lalu membandingkan dengan suara asli.',
      urlLabel: 'Tautan YouTube',
      urlPlaceholder: 'https://www.youtube.com/watch?v=…',
      paste: 'Tempel',
      start: 'Mulai shadowing',
      sampleCta: 'Atau buka pelajaran contoh (tanpa video)',
      step1Title: 'Tempel tautan',
      step1Body: 'Tautan watch, shorts, dan youtu.be semuanya bisa. Video tetap diputar di YouTube.',
      step2Title: 'Putar satu baris sekali',
      step2Body: 'Pemutar berhenti di akhir setiap kalimat, jadi Anda bisa mengulang tanpa mengejar tombol jeda.',
      step3Title: 'Rekam dan bandingkan',
      step3Body: 'Rekam hingga 30 detik, lalu berganti antara suara Anda dan kalimat asli.',
      fallbackTitle: 'Dari mana subtitelnya',
      sourceAutoShort: 'Otomatis',
      fallbackAuto: 'Kami mencoba endpoint takarir publik YouTube lebih dulu. Browser memblokir sebagian besar permintaan ini, jadi gagal itu normal.',
      sourcePasteShort: 'Tempel',
      fallbackPaste: 'Tempel berkas SRT, VTT, atau teks satu kalimat per baris — diproses di browser Anda.',
      sourceSampleShort: 'Contoh',
      fallbackSample: 'Pelajaran contoh 24 baris selalu tersedia, jadi alur latihan tidak pernah buntu.',
      back: 'Kembali',
      importTitle: 'Tambahkan subtitel manual',
      importReason: 'Takarir otomatis tidak dapat dimuat. Ini wajar: YouTube memblokir sebagian besar permintaan lintas asal, dan banyak video tidak punya takarir publik.',
      importLabel: 'Subtitel',
      importPlaceholder: 'Tempel SRT, VTT, atau satu kalimat per baris…',
      importHint: 'Menerima SRT, VTT, ekspor XML YouTube, atau satu kalimat per baris. Teks biasa akan diberi waktu perkiraan.',
      usePasted: 'Pakai subtitel ini',
      useSample: 'Pakai pelajaran contoh',
      videoLabel: 'Video YouTube',
      finish: 'Selesai',
      playerLoading: 'Memuat pemutar YouTube…',
      sourceGroup: 'Sumber subtitel',
      sourceAuto: 'Otomatis',
      sourcePaste: 'Tempel',
      sourceSample: 'Contoh',
      prev: 'Sebelumnya',
      playSentence: 'Putar kalimat ini',
      loop: 'Ulang',
      next: 'Berikutnya',
      speed: 'Kecepatan',
      recReady: 'Siap merekam',
      micRequest: 'Meminta izin mikrofon…',
      record: 'Rekam',
      reRecord: 'Rekam ulang',
      errVideoLink: 'Itu tautan video, bukan subtitel. Tempel berkas subtitel SRT/VTT, atau pakai pelajaran contoh.',
      noTimeline: 'Subtitel ini tidak punya garis waktu, jadi kalimat tidak bisa dilompati. Tempel SRT/VTT bertimestamp, atau pakai contoh.',
      sizeLabel: 'Panjang kalimat',
      sizeShort: 'Pendek',
      sizeStandard: 'Standar',
      sizeLong: 'Panjang',
      translateShow: 'Tampilkan terjemahan',
      translateHide: 'Sembunyikan terjemahan',
      noTranslation: 'Belum ada terjemahan',
      myRecording: 'Rekaman saya',
      currentLine: 'Kalimat saat ini',
      playing: 'Memutar…',
      deleteRecording: 'Hapus',
      playMine: 'Rekaman saya',
      playOriginal: 'Asli',
      recHint: 'Maksimal 30 detik per baris. Merekam ulang menggantikan rekaman sebelumnya.',
      doneTitle: 'Sesi selesai',
      doneLede: 'Ini yang Anda lakukan di sesi ini. Tidak ada yang diunggah — angkanya hanya dari browser ini.',
      doneSentences: 'Baris dilatih',
      doneRecordings: 'Rekaman dibuat',
      doneTime: 'Waktu latihan',
      restart: 'Mulai lagi',
      doneHint: 'Progres disimpan di browser ini per video, jadi membuka tautan yang sama akan melanjutkan dari titik berhenti.',
      disclaimerTitle: 'Sebelum mulai / 使用前必读',
      invalidUrl: 'Itu bukan tautan YouTube. Gunakan tautan watch, shorts, atau youtu.be.',
      emptyUrl: 'Tempel tautan YouTube dulu.',
      autoTrying: 'Mencoba memuat takarir otomatis…',
      autoFailed: 'Takarir otomatis tidak tersedia.',
      statusSample: 'Pelajaran contoh',
      statusManual: 'Subtitel ditempel',
      playerUnavailable: 'Pemutar YouTube gagal dimuat. Pastikan YouTube dapat diakses, lalu muat ulang. Subtitel dan perekaman tetap berfungsi.',
      sampleMode: 'Mode contoh: tidak ada video, jadi tidak ada audio asli untuk dibandingkan.',
      micDenied: 'Akses mikrofon diblokir. Izinkan di pengaturan browser, lalu coba lagi.',
      micMissing: 'Tidak ada mikrofon di perangkat ini.',
      micUnsupported: 'Browser ini tidak dapat merekam di sini. Coba Chrome atau Safari melalui https atau localhost.',
      recording: 'Merekam…',
      recordStop: 'Berhenti',
      recorded: 'Rekaman tersimpan',
      recTooLong: 'Berhenti pada 30 detik.',
      playMineMissing: 'Rekam kalimat ini dulu.',
      subsEmpty: 'Tempel subtitel dulu.',
      subsParseFailed: 'Tidak ada baris yang bisa dipakai.',
      noCues: 'Belum ada subtitel.'
    }
  };

  var LANGS = ['en', 'zh', 'vi', 'id'];
  var STORAGE_KEY = 'shadowpro.lang';
  var current = 'en';

  function readStored() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) || '';
    } catch (err) {
      return '';
    }
  }

  function detect() {
    var stored = readStored();
    if (LANGS.indexOf(stored) >= 0) return stored;
    var nav = (navigator.language || navigator.userLanguage || 'en').toLowerCase();
    if (nav.indexOf('zh') === 0) return 'zh';
    if (nav.indexOf('vi') === 0) return 'vi';
    if (nav.indexOf('id') === 0 || nav.indexOf('in') === 0) return 'id';
    return 'en';
  }

  function t(key) {
    var dict = DICT[current] || DICT.en;
    if (dict[key] !== undefined) return dict[key];
    return DICT.en[key] !== undefined ? DICT.en[key] : key;
  }

  function apply(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll('[data-i18n]');
    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute('data-i18n');
      var value = t(key);
      if (value) node.textContent = value;
    });

    Array.prototype.forEach.call(scope.querySelectorAll('[data-i18n-ph]'), function (node) {
      var key = node.getAttribute('data-i18n-ph');
      var value = t(key);
      if (value) node.setAttribute('placeholder', value);
    });

    Array.prototype.forEach.call(scope.querySelectorAll('[data-i18n-aria]'), function (node) {
      var key = node.getAttribute('data-i18n-aria');
      var value = t(key);
      if (value) node.setAttribute('aria-label', value);
    });

    var select = document.getElementById('lang-select');
    if (select && select.value !== current) select.value = current;

    document.documentElement.setAttribute('lang', current === 'zh' ? 'zh-CN' : current);
  }

  function setLang(lang) {
    if (LANGS.indexOf(lang) < 0) return;
    current = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch (err) {
      /* storage may be unavailable */
    }
    apply(document);
    document.dispatchEvent(new CustomEvent('sp:lang', { detail: { lang: lang } }));
  }

  function getLang() {
    return current;
  }

  current = detect();

  window.SP = window.SP || {};
  window.SP.i18n = {
    t: t,
    apply: apply,
    setLang: setLang,
    getLang: getLang,
    langs: LANGS
  };
})();