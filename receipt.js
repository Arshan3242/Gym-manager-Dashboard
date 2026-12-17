(function () {
  function loadJsPDF() {
    return new Promise(function (resolve, reject) {
      var lib = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
      if (lib) return resolve(lib);

      var s = document.createElement('script');
      s.src = 'https://cdnjs.' + 'cloudflare.com';
      s.onload = function () {
        var loaded = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
        if (loaded) resolve(loaded);
        else reject(new Error('jsPDF constructor missing'));
      };
      s.onerror = function () {
        reject(new Error('Failed to download jsPDF from internet'));
      };
      document.head.appendChild(s);
    });
  }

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
        alert('Error: Member ID not found on button.');
        return;
      }

      buildAndSharePDF(memberId);
    }
  }, true);

  async function buildAndSharePDF(memberId) {
    try {
      var rawList = localStorage.getItem('gymflow_members_v1');
      var list = rawList ? JSON.parse(rawList) : (typeof members !== 'undefined' ? members : []);
      var member = null;

      for (var i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(memberId)) {
          member = list[i];
          break;
        }
      }

      if (!member) {
        alert('Member not found for ID: ' + memberId);
        return;
      }

      var JsPDF = await loadJsPDF();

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
      var amountStr  = 'Rs. ' + amount.toLocaleString('en-IN') + '/-';

      function clean(str) {
        return String(str || '').replace(/[^\x20-\x7E]/g, '').replace(/₹/g, 'Rs. ').trim();
      }

      var doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
      var W = doc.internal.pageSize.getWidth();
      var H = doc.internal.pageSize.getHeight();

      // White A5 Background & Border
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, W, H, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.rect(5, 5, W - 10, H - 10, 'S');

      // Header Banner
      doc.setFillColor(15, 23, 42);
      doc.rect(5, 5, W - 10, 36, 'F');
      doc.setFillColor(16, 185, 129);
      doc.rect(5, 41, W - 10, 2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(255, 255, 255);
      doc.text(clean(gymName).toUpperCase(), W / 2, 18, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text(clean(gymTagline), W / 2, 25, { align: 'center' });

      var contactLine = clean(gymPhone + (gymPhone && gymAddress ? ' | ' : '') + gymAddress);
      if (contactLine) {
        doc.setFontSize(7.5);
        doc.setTextColor(203, 213, 225);
        doc.text(contactLine, W / 2, 32, { align: 'center' });
      }

      // Receipt Heading & PAID Stamp
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('OFFICIAL FEE RECEIPT', 12, 53);

      doc.setFillColor(220, 252, 231);
      doc.setDrawColor(16, 185, 129);
      doc.roundedRect(W - 34, 47, 22, 8, 1.5, 1.5, 'FD');
      doc.setFontSize(8.5);
      doc.setTextColor(5, 150, 105);
      doc.text('PAID', W - 23, 52.5, { align: 'center' });

      // Receipt Meta Box
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(12, 58, W - 24, 12, 2, 2, 'FD');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Receipt No: ' + clean(receiptId), 16, 65.5);
      doc.text('Date: ' + clean(payDate), W - 16, 65.5, { align: 'right' });

      // Member Details Rows
      var rows = [
        ['Member Name', clean(member.name) || 'Member'],
        ['Mobile Number', '+91 ' + clean(member.phone)],
        ['Membership Plan', clean(planType)],
        ['Valid Till (Expiry)', clean(expiryDate)],
        ['Payment Status', 'Verified & Paid']
      ];

      var y = 80;
      for (var r = 0; r < rows.length; r++) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(rows[r][0], 14, y);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(rows[r][1], W - 14, y, { align: 'right' });

        if (r < rows.length - 1) {
          doc.setDrawColor(241, 245, 249);
          doc.line(14, y + 4, W - 14, y + 4);
        }
        y += 11;
      }

      // Total Amount Box
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(16, 185, 129);
      doc.roundedRect(12, y + 2, W - 24, 16, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(6, 95, 70);
      doc.text('TOTAL AMOUNT PAID', 17, y + 11.5);
      doc.setFontSize(13);
      doc.setTextColor(5, 150, 105);
      doc.text(amountStr, W - 17, y + 12, { align: 'right' });

      // Footer
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text('Thank you for training with us! Stay Fit, Stay Strong.', W / 2, H - 12, { align: 'center' });

      var safeName = (member.name || 'Member').replace(/[^a-zA-Z0-9]/g, '_');
      var fileName = 'Receipt_' + safeName + '.pdf';
      var pdfBlob  = doc.output('blob');
      var pdfFile  = new File([pdfBlob], fileName, { type: 'application/pdf' });

      // Mobile Native File Share (Attaches PDF directly to WhatsApp)
      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: fileName
          });
          return;
        } catch (shareErr) {
          if (shareErr.name === 'AbortError') return;
        }
      }

      // Desktop / Fallback: Download PDF + Open WhatsApp
      doc.save(fileName);

      var digits = String(member.phone || '').replace(/\D/g, '');
      if (digits.length === 10) digits = '91' + digits;

      var waText = 'Hello ' + (member.name || 'Member') + ', your gym fee Rs. ' + amount + ' is received. Receipt ID: ' + receiptId + ', Valid Till: ' + expiryDate + '. - ' + gymName;
      var waFullUrl = 'https://api.' + 'whatsapp.com' + digits + '&text=' + encodeURIComponent(waText);

      window.open(waFullUrl, '_blank', 'noopener,noreferrer');

    } catch (err) {
      alert('PDF Error: ' + err.message);
    }
  }
})();
