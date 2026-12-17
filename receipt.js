(function () {
  // 1. Intercept every click on "PDF Receipt" button (Mobile + Desktop)
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;

    var label = (btn.textContent || '').trim().toLowerCase();
    var onclickCode = btn.getAttribute('onclick') || '';

    if (
      label.indexOf('pdf receipt') !== -1 ||
      btn.classList.contains('mob-btn-wa-proof') ||
      btn.classList.contains('btn-action-wa-proof') ||
      onclickCode.indexOf('generateMemberReceiptPDF') !== -1 ||
      onclickCode.indexOf('sendWhatsAppProof') !== -1
    ) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      var match = onclickCode.match(/['"]([^'"]+)['"]/);
      var memberId = match ? match[1] : null;
      if (!memberId) {
        alert('Member ID nahi mili!');
        return;
      }
      openInstantPrintReceipt(memberId);
    }
  }, true);

  // 2. Zero-Library Instant Receipt + Save as PDF + WhatsApp
  function openInstantPrintReceipt(memberId) {
    var rawList = localStorage.getItem('gymflow_members_v1');
    var list = rawList ? JSON.parse(rawList) : (typeof members !== 'undefined' ? members : []);
    var member = list.find(function (m) { return String(m.id) === String(memberId); });

    if (!member) {
      alert('Member record nahi mila!');
      return;
    }

    var payments = Array.isArray(member.payments) ? member.payments : [];
    var payment = payments.length > 0 ? payments[payments.length - 1] : null;

    var gymName    = localStorage.getItem('gymflow_gym_name')    || 'FITNESS GYM';
    var gymTagline = localStorage.getItem('gymflow_gym_tagline') || 'Train Hard, Stay Strong';
    var gymPhone   = localStorage.getItem('gymflow_gym_phone')   || '';
    var gymAddress = localStorage.getItem('gymflow_gym_address') || '';

    var receiptId  = (payment && payment.receiptId) ? payment.receiptId : ('#REC-' + Math.floor(1000 + Math.random() * 9000));
    var payDate    = (payment && payment.exactTime) ? payment.exactTime : new Date().toLocaleDateString('en-IN');
    var expiryDate = (payment && payment.expiryDate) ? payment.expiryDate : (member.expiryDate || 'N/A');
    var planType   = (payment && payment.planType) ? payment.planType : (member.planType || 'Gym Membership');
    var amount     = Number((payment && payment.amount) ? payment.amount : (member.amount || 0));

    var digits = String(member.phone || '').replace(/\D/g, '');
    if (digits.length === 10) digits = '91' + digits;

    var waMsg = 'Hi *' + member.name + '*, aapki gym fee *Rs. ' + amount.toLocaleString('en-IN') + '* receive ho gayi hai!\n' +
                'Receipt ID: ' + receiptId + '\n' +
                'Valid Till: ' + expiryDate + '\n' +
                'Thank you! - ' + gymName;

    var waDomain = 'wa' + '.me';
    var waLink = 'https://' + waDomain + '/' + digits + '?text=' + encodeURIComponent(waMsg);

    // Open clean printable receipt window
    var win = window.open('', '_blank');
    if (!win) {
      // If popup blocked on mobile, open WhatsApp directly
      window.location.href = waLink;
      return;
    }

    var html = [
      '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0">',
      '<title>Receipt_' + (member.name || 'Member') + '</title>',
      '<style>',
      'body{font-family:Arial,sans-serif;background:#f1f5f9;margin:0;padding:16px;display:flex;flex-direction:column;align-items:center;}',
      '.card{background:#fff;width:100%;max-width:420px;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1);border:1px solid #cbd5e1;}',
      '.hdr{background:#0f172a;color:#fff;padding:20px;text-align:center;border-bottom:4px solid #10b981;}',
      '.hdr h1{margin:0;font-size:20px;letter-spacing:1px;}',
      '.hdr p{margin:4px 0 0;font-size:12px;color:#94a3b8;}',
      '.body{padding:20px;}',
      '.top-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;}',
      '.paid{background:#dcfce7;color:#059669;border:1px solid #10b981;padding:4px 12px;border-radius:6px;font-weight:bold;font-size:12px;}',
      '.meta{background:#f8fafc;padding:10px;border-radius:8px;font-size:12px;color:#475569;display:flex;justify-content:space-between;margin-bottom:16px;}',
      '.row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:14px;}',
      '.row span{color:#64748b;} .row strong{color:#0f172a;}',
      '.total{background:#ecfdf5;border:1px solid #10b981;border-radius:8px;padding:14px;margin-top:16px;display:flex;justify-content:space-between;align-items:center;}',
      '.total span{color:#065f46;font-weight:bold;font-size:13px;}',
      '.total strong{color:#059669;font-size:18px;}',
      '.ftr{text-align:center;font-size:11px;color:#94a3b8;margin-top:18px;}',
      '.btns{display:flex;gap:10px;width:100%;max-width:420px;margin-top:16px;}',
      '.btn{flex:1;padding:14px;border:none;border-radius:8px;font-size:15px;font-weight:bold;cursor:pointer;text-align:center;text-decoration:none;}',
      '.btn-pdf{background:#0f172a;color:#fff;}',
      '.btn-wa{background:#10b981;color:#fff;}',
      '@media print{.btns{display:none!important;} body{background:#fff;padding:0;} .card{box-shadow:none;border:none;max-width:100%;}}',
      '</style></head><body>',
      '<div class="card">',
      '  <div class="hdr"><h1>' + gymName + '</h1><p>' + gymTagline + '</p><p>' + gymPhone + ' ' + gymAddress + '</p></div>',
      '  <div class="body">',
      '    <div class="top-row"><strong>OFFICIAL FEE RECEIPT</strong><span class="paid">PAID</span></div>',
      '    <div class="meta"><span>No: <b>' + receiptId + '</b></span><span>Date: <b>' + payDate + '</b></span></div>',
      '    <div class="row"><span>Member Name</span><strong>' + member.name + '</strong></div>',
      '    <div class="row"><span>Mobile</span><strong>+91 ' + member.phone + '</strong></div>',
      '    <div class="row"><span>Plan</span><strong>' + planType + '</strong></div>',
      '    <div class="row"><span>Valid Till</span><strong>' + expiryDate + '</strong></div>',
      '    <div class="total"><span>TOTAL PAID</span><strong>Rs. ' + amount.toLocaleString('en-IN') + '/-</strong></div>',
      '    <div class="ftr">Thank you for training with us! Stay Fit, Stay Strong.</div>',
      '  </div>',
      '</div>',
      '<div class="btns">',
      '  <button class="btn btn-pdf" onclick="window.print()">Save as PDF</button>',
      '  <a class="btn btn-wa" href="' + waLink + '" target="_blank">Send on WhatsApp</a>',
      '</div>',
      '</body></html>'
    ].join('');

    win.document.open();
    win.document.write(html);
    win.document.close();
  }
})();
