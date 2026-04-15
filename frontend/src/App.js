import React, { useState, useRef, useMemo } from "react";
import ModelViewer from "./components/ModelViewer";
import ExportPanel from "./components/export/ExportPanel";
import "./App.css";

import { initializePlugins } from "./core/pluginLoader";
import { listPlugins } from "./core/pluginRegistry";
import { createUploadController } from "./controllers/uploadController";
import { createExportController } from "./controllers/exportController";

// Initialize plugins once at app startup (idempotent).
initializePlugins();

function App() {
    const [selectedFile, setSelectedFile] = useState(null);
    const [modelUrl, setModelUrl] = useState(null);
    const [uploadStatus, setUploadStatus] = useState("");
    const [showTestCube, setShowTestCube] = useState(true);
    const [show3DViewer, setShow3DViewer] = useState(true);

    const [isRecording, setIsRecording] = useState(false);
    const [recordingProgress, setRecordingProgress] = useState(0);
    const [capturedVideoUrl, setCapturedVideoUrl] = useState(null);
    const [showExportPanel, setShowExportPanel] = useState(false);
    const [activeFormat, setActiveFormat] = useState('mp4');

    const mediaRecorderRef = useRef(null);
    const progressIntervalRef = useRef(null);
    const canvasRef = useRef(null);

    const uploadController = useMemo(
        () =>
            createUploadController({
                setSelectedFile,
                setUploadStatus,
                setModelUrl,
                setShowTestCube,
            }),
        []
    );

    const exportController = useMemo(
        () =>
            createExportController({
                setIsRecording,
                setRecordingProgress,
                setCapturedVideoUrl,
                setShowExportPanel,
                mediaRecorderRef,
                progressIntervalRef,
            }),
        []
    );

    const availableExporterFormats = useMemo(() => {
        try {
            return listPlugins().exporters;
        } catch {
            return [];
        }
    }, []);

  // =========================
  // UI
  // =========================
    return (
    <div className="app-layout gradient-animated">
      {/* HEADER */}
        <div className="header glass">
        <h1 className="hologram-text">🚀 HoloForge</h1>

        <div className="controls">
            <input type="file" onChange={uploadController.handleFileSelect} />

            <button className="hover-glow" onClick={() => setShowTestCube(!showTestCube)}>
            Toggle Cube
            </button>

            <button className="hover-glow" onClick={() => setShow3DViewer(!show3DViewer)}>
            Toggle Viewer
            </button>

            <button
            className="hover-glow"
            onClick={() => {
                if (isRecording) {
                    exportController.stopRecording();
                } else {
                    exportController.startRecording(canvasRef.current, undefined, { greenScreen: activeFormat === 'webm_alpha' || activeFormat === 'prores' });
                }
            }}
            >
            {isRecording
                ? `Recording ${Math.round(recordingProgress)}%`
                : "Generate Video"}
            </button>
        </div>

        {uploadStatus && <p className="status-complete">{uploadStatus}</p>}
        {availableExporterFormats.length > 0 && (
            <p className="status-complete">
                Exporters: {availableExporterFormats.join(", ")}
            </p>
        )}
        </div>

      {/* VIEWER */}
        <div className="viewer-container">
        {show3DViewer && (
            <ModelViewer
              modelUrl={modelUrl}
              showTestCube={showTestCube}
              canvasRef={canvasRef}
              greenScreen={activeFormat === 'webm_alpha' || activeFormat === 'prores'}
            />
        )}
        </div>

      {/* EXPORT */}
        {showExportPanel && (
        <div className="export-panel glass">
            <ExportPanel sourceUrl={capturedVideoUrl} onFormatChange={setActiveFormat} />
        </div>
        )}
    </div>
    );
}

export default App;