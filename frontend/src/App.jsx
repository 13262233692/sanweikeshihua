import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import KeplerMap from './components/KeplerMap';
import ControlPanel from './components/ControlPanel';

const App = () => {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState('');
  const [data, setData] = useState([]);
  const [metadata, setMetadata] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trailLength, setTrailLength] = useState(30);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [enableOutlierDetection, setEnableOutlierDetection] = useState(true);
  const [outlierWindowSize, setOutlierWindowSize] = useState(10);
  const [outlierZThreshold, setOutlierZThreshold] = useState(3.0);

  const animationRef = useRef(null);
  const abortControllerRef = useRef(null);
  const playbackSpeedRef = useRef(playbackSpeed);
  const isPlayingRef = useRef(isPlaying);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    fetchFiles();
  }, []);

  useEffect(() => {
    if (isPlaying && data.length > 0 && !isDragging) {
      startAnimation();
    } else {
      stopAnimation();
    }
    return () => stopAnimation();
  }, [isPlaying, data.length, isDragging]);

  const fetchFiles = useCallback(async () => {
    try {
      const response = await fetch('/api/files');
      const result = await response.json();
      if (result.files) {
        setFiles(result.files);
      }
    } catch (err) {
      setError('无法连接到后端服务');
    }
  }, []);

  const loadDataStreaming = useCallback(async () => {
    if (!selectedFile) return;

    setError('');
    setData([]);
    setIsStreaming(true);
    setCurrentTime(0);
    setIsPlaying(false);
    setIsDragging(false);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    const params = new URLSearchParams({
      file: selectedFile,
      outlier_detection: enableOutlierDetection ? 'true' : 'false',
      window_size: outlierWindowSize.toString(),
      z_threshold: outlierZThreshold.toString()
    });

    try {
      const metadataResponse = await fetch(`/api/metadata?${params}`);
      const metadataResult = await metadataResponse.json();
      if (metadataResult.error) {
        throw new Error(metadataResult.error);
      }
      setMetadata(metadataResult);

      params.append('speed', '0');
      const response = await fetch(`/api/stream?${params.toString()}`, {
        signal: abortControllerRef.current.signal
      });

      if (!response.ok) {
        throw new Error('网络请求失败');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const loadedData = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim()) {
            try {
              const dataPoint = JSON.parse(line);
              loadedData.push(dataPoint);
            } catch (e) {
              console.warn('解析数据行失败:', e);
            }
          }
        }
        setData([...loadedData]);
      }

      if (buffer.trim()) {
        try {
          const dataPoint = JSON.parse(buffer);
          loadedData.push(dataPoint);
          setData([...loadedData]);
        } catch (e) {
          console.warn('解析剩余数据失败:', e);
        }
      }

      setIsStreaming(false);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(`加载数据失败: ${err.message}`);
      }
      setIsStreaming(false);
    }
  }, [selectedFile, enableOutlierDetection, outlierWindowSize, outlierZThreshold]);

  const startAnimation = useCallback(() => {
    stopAnimation();
    const animate = () => {
      if (!isPlayingRef.current) return;

      setCurrentTime((prev) => {
        const next = prev + (0.2 * playbackSpeedRef.current);
        if (next >= 100) {
          queueMicrotask(() => setIsPlaying(false));
          return 100;
        }
        return next;
      });
      animationRef.current = requestAnimationFrame(animate);
    };
    animationRef.current = requestAnimationFrame(animate);
  }, []);

  const stopAnimation = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  const handlePlayToggle = useCallback(() => {
    setCurrentTime((prev) => {
      if (prev >= 100) {
        return 0;
      }
      return prev;
    });
    setIsPlaying((prev) => !prev);
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  const handleTimeChange = useCallback((value) => {
    setCurrentTime(value);
  }, []);

  const handleDragStart = useCallback(() => {
    setIsDragging(true);
  }, []);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  const currentDataPoint = useMemo(() => {
    if (!data || data.length === 0) return null;
    const index = Math.min(
      Math.floor((currentTime / 100) * data.length),
      data.length - 1
    );
    return data[index];
  }, [data, currentTime]);

  const trailData = useMemo(() => {
    if (!data || data.length === 0) return [];
    const currentIndex = Math.min(
      Math.floor((currentTime / 100) * data.length),
      data.length - 1
    );
    const startIndex = Math.max(0, currentIndex - trailLength);
    return data.slice(startIndex, currentIndex + 1).map((d, i, arr) => ({
      ...d,
      progress: arr.length <= 1 ? 1 : i / (arr.length - 1)
    }));
  }, [data, currentTime, trailLength]);

  const pathData = useMemo(() => {
    if (trailData.length < 2) return [];
    const paths = [];
    for (let i = 0; i < trailData.length - 1; i++) {
      const start = trailData[i];
      const end = trailData[i + 1];
      paths.push({
        path: [
          [start.paleolon, start.paleolat],
          [end.paleolon, end.paleolat]
        ],
        progress: start.progress,
        age_ma: end.age_ma
      });
    }
    return paths;
  }, [trailData]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div style={{
        position: 'absolute',
        top: 20,
        left: 20,
        zIndex: 1000,
        pointerEvents: 'none'
      }}>
        <h1 style={{
          color: 'white',
          margin: 0,
          fontSize: '24px',
          fontWeight: 700,
          textShadow: '0 2px 8px rgba(0, 0, 0, 0.5)',
          letterSpacing: '1px'
        }}>
          古地磁漂移可视化系统
        </h1>
        <p style={{
          color: 'rgba(255, 255, 255, 0.7)',
          margin: '8px 0 0 0',
          fontSize: '13px',
          textShadow: '0 1px 4px rgba(0, 0, 0, 0.5)'
        }}>
          基于 WebGL 的三维地极漂移轨迹实时渲染
        </p>
      </div>

      {error && (
        <div style={{
          position: 'absolute',
          top: 100,
          left: 20,
          right: 360,
          background: 'rgba(220, 38, 38, 0.9)',
          color: 'white',
          padding: '12px 20px',
          borderRadius: 8,
          zIndex: 1001,
          fontSize: '14px'
        }}>
          {error}
        </div>
      )}

      {isStreaming && (
        <div style={{
          position: 'absolute',
          bottom: 40,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(15, 25, 45, 0.95)',
          color: '#7dd3fc',
          padding: '12px 24px',
          borderRadius: 8,
          zIndex: 1001,
          fontSize: '14px',
          border: '1px solid rgba(100, 150, 255, 0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}>
          <div style={{
            width: '16px',
            height: '16px',
            border: '2px solid rgba(125, 211, 252, 0.3)',
            borderTopColor: '#7dd3fc',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          正在接收数据流... 已加载 {data.length} 个点
        </div>
      )}

      <KeplerMap
        trailData={trailData}
        pathData={pathData}
        currentPoint={currentDataPoint}
      />

      <ControlPanel
        files={files}
        selectedFile={selectedFile}
        onFileSelect={setSelectedFile}
        currentTime={currentTime}
        onTimeChange={handleTimeChange}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        isPlaying={isPlaying}
        onPlayToggle={handlePlayToggle}
        trailLength={trailLength}
        onTrailLengthChange={setTrailLength}
        playbackSpeed={playbackSpeed}
        onSpeedChange={setPlaybackSpeed}
        metadata={metadata}
        currentDataPoint={currentDataPoint}
        onReset={handleReset}
        onLoadData={loadDataStreaming}
        enableOutlierDetection={enableOutlierDetection}
        onOutlierDetectionChange={setEnableOutlierDetection}
        outlierWindowSize={outlierWindowSize}
        onWindowSizeChange={setOutlierWindowSize}
        outlierZThreshold={outlierZThreshold}
        onZThresholdChange={setOutlierZThreshold}
      />

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #60a5fa;
          cursor: pointer;
          box-shadow: 0 0 8px rgba(96, 165, 250, 0.6);
          transition: all 0.2s ease;
        }
        input[type="range"]::-webkit-slider-thumb:hover {
          transform: scale(1.2);
          box-shadow: 0 0 12px rgba(96, 165, 250, 0.8);
        }
      `}</style>
    </div>
  );
};

export default App;
