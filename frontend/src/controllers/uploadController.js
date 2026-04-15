import { uploadModel } from '../services/uploadService';

export function createUploadController({
  setSelectedFile,
  setUploadStatus,
  setModelUrl,
  setShowTestCube,
}) {
  return {
    async handleFileSelect(event) {
      const file = event?.target?.files?.[0];
      if (!file) return;

      setSelectedFile(file);
      setUploadStatus('Uploading...');

      try {
        const { fileUrl } = await uploadModel(file);

        setModelUrl(fileUrl);
        setShowTestCube(false);
        setUploadStatus('✅ Upload successful');
      } catch (error) {
        setUploadStatus(`❌ ${error?.response?.data?.detail || error.message}`);
      }
    },
  };
}

