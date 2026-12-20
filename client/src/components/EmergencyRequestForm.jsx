import React, { useState } from 'react';
import axios from 'axios';
import { FileCheck2, FileImage, Sparkles, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { HospitalAutocompleteInput } from './HospitalAutocompleteInput';
const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

/**
 * Component: EmergencyRequestForm
 * Purpose: Allows a Seeker to create an emergency blood request, select/search hospital coordinates,
 *          and upload a Hospital Requisition Slip for real Tesseract.js OCR verification.
 */
export function EmergencyRequestForm({ hospitals, mapsEnabled, onRequestCreated, onRequireAuth }) {
  const { token, user } = useAuth();
  const [patientName, setPatientName] = useState('');
  const [requiredBloodGroup, setRequiredBloodGroup] = useState('O+');
  const [unitsNeeded, setUnitsNeeded] = useState(2);
  const [hospitalName, setHospitalName] = useState(
    hospitals[0]?.name || 'Seth Govind Das Victoria District Hospital',
  );
  const [hospitalCoords, setHospitalCoords] = useState({
    lat: hospitals[0]?.lat || 23.1687,
    lng: hospitals[0]?.lng || 79.9334,
  });
  const [slipFile, setSlipFile] = useState(null);
  const [slipPreviewUrl, setSlipPreviewUrl] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Function: generateSampleRequisitionSlip
   * Purpose: Renders a realistic hospital blood requisition slip PNG onto an offscreen canvas
   *          so testers can verify real Tesseract.js OCR execution without hunting for local images.
   */
  const generateSampleRequisitionSlip = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(18, 18, canvas.width - 36, 58);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('HOSPITAL BLOOD BANK REQUISITION SLIP', 38, 56);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`Hospital: ${hospitalName.slice(0, 42)}`, 38, 118);
    ctx.font = '19px sans-serif';
    ctx.fillText(`Patient Name: ${patientName || 'Emergency Trauma Case'}`, 38, 162);
    ctx.fillText(`Required Blood Group: ${requiredBloodGroup}`, 38, 206);
    ctx.fillText(`Units Requested: ${unitsNeeded} Unit(s) Packed RBC`, 38, 250);
    ctx.fillText('Ward / Unit: Emergency ICU Transfusion Desk', 38, 294);
    ctx.fillText(
      `Date: ${new Date().toLocaleDateString('en-IN')} · Duty Medical Officer Verified`,
      38,
      344,
    );
    canvas.toBlob((blob) => {
      if (!blob) return;
      const generated = new File([blob], `hospital-slip-${Date.now()}.png`, {
        type: 'image/png',
      });
      setSlipFile(generated);
      setSlipPreviewUrl(URL.createObjectURL(generated));
    }, 'image/png');
  };
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSlipFile(file);
    setSlipPreviewUrl(URL.createObjectURL(file));
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token || !user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('patientName', patientName);
      formData.append('requiredBloodGroup', requiredBloodGroup);
      formData.append('unitsNeeded', String(unitsNeeded));
      formData.append('hospitalName', hospitalName);
      formData.append('lat', String(hospitalCoords.lat));
      formData.append('lng', String(hospitalCoords.lng));
      if (slipFile) {
        formData.append('requisitionSlip', slipFile);
      }
      const res = await axios.post('/api/requests', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      onRequestCreated(res.data.request);
    } catch (err) {
      const msg = err?.response?.data?.error || 'Failed to broadcast emergency request.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 text-balance">
          Broadcast Emergency Blood Request
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Verified requisition slips trigger instant 2 km geospatial alerts to eligible nearby
          donors without exposing personal phone numbers.
        </p>
      </div>

      {!user && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <span>Sign in (or pick a Demo Seeker account) to broadcast a live request.</span>
          <button
            type="button"
            onClick={onRequireAuth}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Open Sign In / Demo Switcher
          </button>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-12"
      >
        <div className="space-y-4 lg:col-span-7">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Patient Name</label>
            <input
              required
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="e.g., Rohan Verma"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Required Blood Group
              </label>
              <select
                value={requiredBloodGroup}
                onChange={(e) => setRequiredBloodGroup(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-red-600 focus:outline-none"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Units Needed</label>
              <input
                type="number"
                min={1}
                max={6}
                value={unitsNeeded}
                onChange={(e) => setUnitsNeeded(Number(e.target.value) || 1)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-red-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Hospital Venue & Coordinates
            </label>
            <HospitalAutocompleteInput
              value={hospitalName}
              hospitals={hospitals}
              mapsEnabled={mapsEnabled}
              onSelectHospital={(sel) => {
                setHospitalName(sel.hospitalName);
                setHospitalCoords({ lat: sel.lat, lng: sel.lng });
              }}
            />
            <div className="mt-1.5 font-mono text-xs text-slate-500 tabular-nums">
              Pinned: {hospitalCoords.lat.toFixed(4)}, {hospitalCoords.lng.toFixed(4)}
            </div>
          </div>
        </div>

        {/* Hospital Requisition Slip Upload + Tesseract OCR */}
        <div className="flex flex-col justify-between space-y-4 border-t border-slate-100 pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Hospital Requisition Slip (Tesseract OCR)
              </label>
              <button
                type="button"
                onClick={generateSampleRequisitionSlip}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate Sample Slip
              </button>
            </div>

            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition-colors hover:border-red-400 hover:bg-red-50/30">
              <UploadCloud className="h-6 w-6 text-slate-400" />
              <span className="mt-2 text-xs font-semibold text-slate-700">
                {slipFile ? slipFile.name : 'Upload Slip Photo (PNG / JPG)'}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">
                Local OCR scans for blood type & clinical keywords
              </span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>

            {slipPreviewUrl && (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                <img
                  src={slipPreviewUrl}
                  alt="Hospital requisition slip preview"
                  className="h-32 w-full object-cover"
                />
                <div className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-emerald-700">
                  <FileImage className="h-3.5 w-3.5" />
                  <span>Ready for server-side Tesseract.js OCR scan</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            <FileCheck2 className="h-4 w-4" />
            {submitting
              ? 'Running OCR & Dispatching Alerts...'
              : 'Verify Slip & Broadcast Emergency'}
          </button>
        </div>
      </form>
    </div>
  );
}
