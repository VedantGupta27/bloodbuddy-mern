import { jsPDF } from 'jspdf';

/**
 * Function: generateLifesaverCertificatePdf
 * Purpose: Renders and downloads an official, verifiable PDF Lifesaver Certificate
 *          using jsPDF after Hospital QR Handshake verification completes.
 * Flowchart Node: [QR Verified] -> [Award +100 Honor] -> [Unlock Certificate] -> [jsPDF Render]
 * Inputs: cert (DonationCertificate)
 * Returns: void (triggers browser PDF download)
 */
export function generateLifesaverCertificatePdf(cert) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  // Crisp ivory-white background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, pageH, 'F');
  // Outer crimson medical frame
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(1.8);
  doc.rect(10, 10, pageW - 20, pageH - 20);
  // Inner subtle slate border
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.rect(14, 14, pageW - 28, pageH - 28);
  // Header brand bar
  doc.setFillColor(220, 38, 38);
  doc.rect(14, 14, pageW - 28, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('BLOOD BUDDY · HERO HONOR REGISTRY', 24, 27);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`CERT ID: ${cert.certificateId}`, pageW - 24, 27, { align: 'right' });
  // Main Certificate Title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.text('Official Lifesaver Certificate', pageW / 2, 58, { align: 'center' });
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(
    'This certifies that an in-person, QR-verified emergency blood donation was completed by',
    pageW / 2,
    70,
    { align: 'center' },
  );
  // Donor Name Spotlight
  doc.setTextColor(220, 38, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text(cert.donorName, pageW / 2, 88, { align: 'center' });
  // Underline
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.7);
  doc.line(70, 93, pageW - 70, 93);
  // Donation Metadata Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  const formattedDate = new Date(cert.issuedAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  doc.text(
    `Blood Group Donated: ${cert.bloodGroup}   ·   Honor Points Awarded: +${cert.pointsAwarded}`,
    pageW / 2,
    108,
    { align: 'center' },
  );
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  doc.text(`Hospital Venue: ${cert.hospitalName}`, pageW / 2, 120, { align: 'center' });
  doc.text(`Emergency Patient Reference: ${cert.patientName}`, pageW / 2, 129, {
    align: 'center',
  });
  // Verification Badge Box
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.6);
  doc.roundedRect(pageW / 2 - 62, 140, 124, 14, 2, 2, 'FD');
  doc.setTextColor(5, 150, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('VERIFIED VIA HOSPITAL QR CHECK-IN HANDSHAKE', pageW / 2, 149, {
    align: 'center',
  });
  // Footer Signatures & Cooldown Notice
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Issued Date: ${formattedDate}`, 26, pageH - 32);
  doc.text('Medical Safety Lock: 90-day post-donation cooldown enforced', 26, pageH - 25);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Hospital Blood Bank Gatekeeper', pageW - 26, pageH - 30, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(9);
  doc.text('Blood Buddy Privacy-First P2P Network', pageW - 26, pageH - 24, {
    align: 'right',
  });
  doc.save(`BloodBuddy-Lifesaver-${cert.certificateId}.pdf`);
}
