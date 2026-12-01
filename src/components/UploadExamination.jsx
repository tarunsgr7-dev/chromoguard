import { useRef, useState } from 'react';
import {
  UploadCloud,
  Image as ImageIcon,
  Trash2,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_EXTENSIONS = /\.(jpe?g|png)$/i;

export default function UploadExamination({ onContinue, onBack }) {
  const [sampleId, setSampleId] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileSelection = (file) => {
    if (!file) return;

    const validMime = ALLOWED_TYPES.includes(file.type.toLowerCase());
    const validExt = ALLOWED_EXTENSIONS.test(file.name);

    if (!validMime && !validExt) {
      setError('Unsupported file format. Please upload a JPG, JPEG, or PNG image.');
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      setImageFile(file);
      setImagePreviewUrl(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      setError('Unable to read the selected image file. Please try another file.');
    };
    reader.readAsDataURL(file);
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    handleFileSelection(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelection(file);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreviewUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedId = sampleId.trim();

    if (!trimmedId) {
      setError('Sample ID is required before submitting for demonstration.');
      return;
    }

    if (!imageFile || !imagePreviewUrl) {
      setError('Please select a JPG, JPEG, or PNG image to continue.');
      return;
    }

    setError('');
    if (typeof onContinue === 'function') {
      onContinue({
        sampleId: trimmedId,
        imageFile,
        imagePreviewUrl,
      });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D3A]">New Examination</h1>
          <p className="text-sm text-slate-600 mt-1">
            Enter a demonstration Sample ID and upload a sample image (JPG, JPEG, or PNG).
          </p>
        </div>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-start gap-2.5"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="sample-id-input"
            className="block text-sm font-semibold text-slate-800 mb-2"
          >
            Sample ID <span className="text-purple-600">*</span>
          </label>
          <input
            id="sample-id-input"
            type="text"
            value={sampleId}
            onChange={(e) => {
              setSampleId(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. DEMO-SAMPLE-204"
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Use a non-clinical demonstration identifier only (do not enter real patient data).
          </p>
        </div>

        <div>
          <span className="block text-sm font-semibold text-slate-800 mb-2">
            Examination Image (JPG, JPEG, PNG) <span className="text-purple-600">*</span>
          </span>

          {!imagePreviewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition ${
                isDragging
                  ? 'border-purple-500 bg-purple-50/70'
                  : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40'
              }`}
            >
              <div className="mx-auto h-12 w-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mb-3">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Click to choose an image or drag and drop here
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supported formats: JPG, JPEG, PNG
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <ImageIcon className="h-4 w-4 text-purple-600" />
                  <span className="font-medium truncate max-w-xs">
                    {imageFile?.name || 'Selected image'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Image</span>
                </button>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-200 bg-white flex items-center justify-center max-h-80">
                <img
                  src={imagePreviewUrl}
                  alt={`Preview for ${sampleId || 'uploaded sample'}`}
                  className="max-h-80 w-auto object-contain"
                />
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={handleInputChange}
            className="hidden"
          />
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D3A] via-blue-700 to-purple-700 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition"
          >
            <span>Submit for Demonstration</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
