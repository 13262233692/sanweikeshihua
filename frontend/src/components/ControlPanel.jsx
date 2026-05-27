import React, { useState, useEffect } from 'react';

const ControlPanel = ({
  files,
  selectedFile,
  onFileSelect,
  currentTime,
  onTimeChange,
  onDragStart,
  onDragEnd,
  isPlaying,
  onPlayToggle,
  trailLength,
  onTrailLengthChange,
  playbackSpeed,
  onSpeedChange,
  metadata,
  currentDataPoint,
  onReset,
  onLoadData,
  enableOutlierDetection,
  onOutlierDetectionChange,
  outlierWindowSize,
  onWindowSizeChange,
  outlierZThreshold,
  onZThresholdChange
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const formatTimeLabel = (value) => {
    if (!metadata || !metadata.age_range) return `${value}%`;
    const age = metadata.age_range.min + (value / 100) * (metadata.age_range.max - metadata.age_range.min);
    return `${age.toFixed(1)} Ma`;
  };

  const getCurrentAge = () => {
    if (currentDataPoint) {
      return currentDataPoint.age_ma.toFixed(2);
    }
    if (metadata && metadata.age_range) {
      const age = metadata.age_range.min + (currentTime / 100) * (metadata.age_range.max - metadata.age_range.min);
      return age.toFixed(2);
    }
    return '0.00';
  };

  return (
    <div
      style={{
        position: 'absolute',
        top: 20,
        right: 20,
        width: isCollapsed ? 50 : 320,
        background: 'rgba(15, 25, 45, 0.95)',
        borderRadius: 12,
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(100, 150, 255, 0.3)',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
        transition: 'width 0.3s ease',
        overflow: 'hidden',
        zIndex: 1000
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: isCollapsed ? '12px 10px' : '16px 20px',
          borderBottom: isCollapsed ? 'none' : '1px solid rgba(100, 150, 255, 0.2)',
          cursor: 'pointer'
        }}
        onClick={() => setIsCollapsed(!isCollapsed)}
      >
        {!isCollapsed && (
          <h3 style={{
            color: '#7dd3fc',
            margin: 0,
            fontSize: '16px',
            fontWeight: 600,
            letterSpacing: '0.5px'
          }}>
            控制面板
          </h3>
        )}
        <span style={{
          color: '#7dd3fc',
          fontSize: '18px',
          transform: isCollapsed ? 'rotate(180deg)' : 'none',
          transition: 'transform 0.3s ease'
        }}>
          {isCollapsed ? '◀' : '▶'}
        </span>
      </div>

      {!isCollapsed && (
        <div style={{ padding: '16px 20px' }}>
          <div style={{ marginBottom: '20px' }}>
            <label style={{
              display: 'block',
              color: '#94a3b8',
              fontSize: '12px',
              marginBottom: '8px',
              fontWeight: 500
            }}>
              数据文件
            </label>
            <select
              value={selectedFile}
              onChange={(e) => onFileSelect(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: 'rgba(30, 41, 59, 0.8)',
                border: '1px solid rgba(100, 150, 255, 0.3)',
                borderRadius: 6,
                color: '#e2e8f0',
                fontSize: '13px',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="">选择数据文件...</option>
              {files.map((file) => (
                <option key={file} value={file}>{file}</option>
              ))}
            </select>
            {selectedFile && (
              <button
                onClick={onLoadData}
                style={{
                  width: '100%',
                  marginTop: '10px',
                  padding: '10px',
                  background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
                  border: 'none',
                  borderRadius: 6,
                  color: 'white',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => e.target.style.transform = 'translateY(-1px)'}
                onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
              >
                加载数据
              </button>
            )}
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{
              display: 'block',
              color: '#94a3b8',
              fontSize: '12px',
              marginBottom: '8px',
              fontWeight: 500
            }}>
              当前年代: <span style={{ color: '#fbbf24', fontWeight: 600 }}>{getCurrentAge()} Ma</span>
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={currentTime}
              onChange={(e) => onTimeChange(Number(e.target.value))}
              onMouseDown={onDragStart}
              onMouseUp={onDragEnd}
              onTouchStart={onDragStart}
              onTouchEnd={onDragEnd}
              style={{
                width: '100%',
                height: '6px',
                borderRadius: 3,
                background: 'rgba(100, 150, 255, 0.2)',
                outline: 'none',
                WebkitAppearance: 'none',
                cursor: 'pointer'
              }}
            />
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: '4px',
              fontSize: '11px',
              color: '#64748b'
            }}>
              <span>{metadata?.age_range?.min.toFixed(0) || 0} Ma</span>
              <span>{metadata?.age_range?.max.toFixed(0) || 100} Ma</span>
            </div>
          </div>

          <div style={{
            display: 'flex',
            gap: '10px',
            marginBottom: '20px'
          }}>
            <button
              onClick={onPlayToggle}
              style={{
                flex: 1,
                padding: '12px',
                background: isPlaying
                  ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                  : 'linear-gradient(135deg, #10b981, #059669)',
                border: 'none',
                borderRadius: 8,
                color: 'white',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {isPlaying ? '⏸ 暂停' : '▶ 播放'}
            </button>
            <button
              onClick={onReset}
              style={{
                padding: '12px 16px',
                background: 'rgba(100, 116, 139, 0.5)',
                border: '1px solid rgba(148, 163, 184, 0.3)',
                borderRadius: 8,
                color: '#e2e8f0',
                fontSize: '14px',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              ↺
            </button>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{
              display: 'block',
              color: '#94a3b8',
              fontSize: '12px',
              marginBottom: '8px',
              fontWeight: 500
            }}>
              播放速度: <span style={{ color: '#7dd3fc' }}>{playbackSpeed}x</span>
            </label>
            <input
              type="range"
              min="0.5"
              max="5"
              step="0.5"
              value={playbackSpeed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              style={{
                width: '100%',
                height: '6px',
                borderRadius: 3,
                background: 'rgba(100, 150, 255, 0.2)',
                outline: 'none',
                WebkitAppearance: 'none',
                cursor: 'pointer'
              }}
            />
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: '4px',
              fontSize: '11px',
              color: '#64748b'
            }}>
              <span>0.5x</span>
              <span>2.5x</span>
              <span>5x</span>
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{
              display: 'block',
              color: '#94a3b8',
              fontSize: '12px',
              marginBottom: '8px',
              fontWeight: 500
            }}>
              尾迹长度: <span style={{ color: '#a78bfa' }}>{trailLength}</span> 点
            </label>
            <input
              type="range"
              min="5"
              max="100"
              step="5"
              value={trailLength}
              onChange={(e) => onTrailLengthChange(Number(e.target.value))}
              style={{
                width: '100%',
                height: '6px',
                borderRadius: 3,
                background: 'rgba(167, 139, 250, 0.2)',
                outline: 'none',
                WebkitAppearance: 'none',
                cursor: 'pointer'
              }}
            />
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: '4px',
              fontSize: '11px',
              color: '#64748b'
            }}>
              <span>短</span>
              <span>中</span>
              <span>长</span>
            </div>
          </div>

          {currentDataPoint && (
            <div style={{
              padding: '12px',
              background: 'rgba(30, 41, 59, 0.6)',
              borderRadius: 8,
              border: '1px solid rgba(100, 150, 255, 0.2)'
            }}>
              <div style={{
                fontSize: '11px',
                color: '#64748b',
                marginBottom: '8px',
                fontWeight: 500,
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                当前数据点
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                fontSize: '12px'
              }}>
                <div style={{ color: '#64748b' }}>古纬度:</div>
                <div style={{ color: '#fbbf24' }}>{currentDataPoint.paleolat.toFixed(2)}°</div>
                <div style={{ color: '#64748b' }}>古经度:</div>
                <div style={{ color: '#fbbf24' }}>{currentDataPoint.paleolon.toFixed(2)}°</div>
                <div style={{ color: '#64748b' }}>采样纬度:</div>
                <div style={{ color: '#7dd3fc' }}>{currentDataPoint.lat.toFixed(2)}°</div>
                <div style={{ color: '#64748b' }}>采样经度:</div>
                <div style={{ color: '#7dd3fc' }}>{currentDataPoint.lon.toFixed(2)}°</div>
              </div>
            </div>
          )}

          <div style={{
            marginBottom: '20px',
            padding: '12px',
            background: 'rgba(139, 92, 246, 0.1)',
            borderRadius: 8,
            border: '1px solid rgba(167, 139, 250, 0.3)'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px'
            }}>
              <span style={{
                fontSize: '12px',
                color: '#a78bfa',
                fontWeight: 600
              }}>
                离群点检测
              </span>
              <label style={{
                position: 'relative',
                display: 'inline-block',
                width: '36px',
                height: '20px',
                cursor: 'pointer'
              }}>
                <input
                  type="checkbox"
                  checked={enableOutlierDetection}
                  onChange={(e) => onOutlierDetectionChange(e.target.checked)}
                  style={{ opacity: 0, width: 0, height: 0 }}
                />
                <span style={{
                  position: 'absolute',
                  inset: 0,
                  background: enableOutlierDetection ? '#a78bfa' : '#475569',
                  borderRadius: '10px',
                  transition: 'background 0.3s'
                }}>
                  <span style={{
                    position: 'absolute',
                    content: '',
                    height: '14px',
                    width: '14px',
                    left: enableOutlierDetection ? '18px' : '3px',
                    bottom: '3px',
                    background: 'white',
                    borderRadius: '50%',
                    transition: 'left 0.3s'
                  }} />
                </span>
              </label>
            </div>

            {enableOutlierDetection && (
              <>
                <div style={{ marginBottom: '10px' }}>
                  <label style={{
                    display: 'block',
                    color: '#94a3b8',
                    fontSize: '11px',
                    marginBottom: '4px'
                  }}>
                    窗口大小: <span style={{ color: '#a78bfa' }}>{outlierWindowSize}</span>
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    step="1"
                    value={outlierWindowSize}
                    onChange={(e) => onWindowSizeChange(Number(e.target.value))}
                    style={{
                      width: '100%',
                      height: '4px',
                      borderRadius: 2,
                      background: 'rgba(167, 139, 250, 0.2)',
                      outline: 'none',
                      WebkitAppearance: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    color: '#94a3b8',
                    fontSize: '11px',
                    marginBottom: '4px'
                  }}>
                    Z-阈值: <span style={{ color: '#a78bfa' }}>{outlierZThreshold.toFixed(1)}</span>
                  </label>
                  <input
                    type="range"
                    min="2.0"
                    max="5.0"
                    step="0.1"
                    value={outlierZThreshold}
                    onChange={(e) => onZThresholdChange(Number(e.target.value))}
                    style={{
                      width: '100%',
                      height: '4px',
                      borderRadius: 2,
                      background: 'rgba(167, 139, 250, 0.2)',
                      outline: 'none',
                      WebkitAppearance: 'none'
                    }}
                  />
                </div>
              </>
            )}
          </div>

          {metadata?.outlier_stats && (
            <div style={{
              marginBottom: '20px',
              padding: '12px',
              background: 'rgba(34, 197, 94, 0.1)',
              borderRadius: 8,
              border: '1px solid rgba(34, 197, 94, 0.3)'
            }}>
              <div style={{
                fontSize: '11px',
                color: '#22c55e',
                marginBottom: '8px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                离群点检测结果
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                fontSize: '12px'
              }}>
                <div style={{ color: '#64748b' }}>总处理点:</div>
                <div style={{ color: '#e2e8f0' }}>{metadata.outlier_stats.total_processed}</div>
                <div style={{ color: '#64748b' }}>有效点:</div>
                <div style={{ color: '#22c55e' }}>{metadata.outlier_stats.accepted_points}</div>
                <div style={{ color: '#64748b' }}>过滤点:</div>
                <div style={{ color: '#ef4444' }}>{metadata.outlier_stats.filtered_outliers}</div>
                <div style={{ color: '#64748b' }}>过滤率:</div>
                <div style={{ color: '#fbbf24' }}>{metadata.outlier_stats.filter_rate}%</div>
              </div>
            </div>
          )}

          {metadata && (
            <div style={{
              marginTop: '16px',
              paddingTop: '16px',
              borderTop: '1px solid rgba(100, 150, 255, 0.2)'
            }}>
              <div style={{
                fontSize: '11px',
                color: '#64748b',
                marginBottom: '8px',
                fontWeight: 500,
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                数据集信息
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                fontSize: '12px'
              }}>
                <div style={{ color: '#64748b' }}>数据点数:</div>
                <div style={{ color: '#e2e8f0' }}>{metadata.total_points}</div>
                <div style={{ color: '#64748b' }}>年代范围:</div>
                <div style={{ color: '#e2e8f0' }}>
                  {metadata.age_range.min.toFixed(0)} - {metadata.age_range.max.toFixed(0)} Ma
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(ControlPanel);
