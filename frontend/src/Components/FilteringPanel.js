import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const FilteringPanel = ({ originalImage, onApply, onClose }) => {
  const [filterType, setFilterType] = useState('linear');
  const [kernelSize, setKernelSize] = useState(5);
  const [sigma, setSigma] = useState(1.5);
  const [medianSize, setMedianSize] = useState(5);
  const [preview, setPreview] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const updatePreview = useCallback(async () => {
    if (!originalImage) return;
    setIsLoading(true);

    let params = {};
    if (filterType === 'linear') {
      params = { size: kernelSize, sigma };
    } else {
      params = { size: medianSize };
    }

    try {
      const res = await axios.post('/api/filter/', {
        image: originalImage,
        filter_type: filterType,
        params
      });
      setPreview(res.data.image);
    } catch (e) {
      console.error(e);
    }
    setIsLoading(false);
  }, [originalImage, filterType, kernelSize, sigma, medianSize]);

  useEffect(() => {
    const timer = setTimeout(updatePreview, 300);
    return () => clearTimeout(timer);
  }, [updatePreview]);

  const handleApply = () => {
    if (preview) {
      onApply(preview);
      onClose();
    }
  };

  return (
    <div style={{
      position: 'fixed', 
      top: 0, 
      right: 0, 
      width: '680px', 
      height: '100vh',
      background: '#1e1e1e', 
      borderLeft: '3px solid #333', 
      padding: '20px',
      overflowY: 'auto', 
      zIndex: 1000, 
      boxShadow: '-4px 0 15px rgba(0,0,0,0.5)'
    }}>
      <h2 style={{ color: '#fff', textAlign: 'center' }}>Фильтрация изображения</h2>

      <select
        value={filterType}
        onChange={(e) => setFilterType(e.target.value)}
        style={{ width: '100%', padding: '10px', marginBottom: '20px', fontSize: '16px' }}
      >
        <option value="linear">Линейная фильтрация</option>
        <option value="median">Медианная фильтрация</option>
      </select>

      {filterType === 'linear' && (
        <div style={{ background: '#676767', padding: '15px', borderRadius: '6px', marginBottom: '20px' }}>
          <div>
            <label>Размер ядра: <strong>{kernelSize} × {kernelSize}</strong></label>
            <input
              type="range"
              min="3"
              max="21"
              step="2"
              value={kernelSize}
              onChange={(e) => setKernelSize(parseInt(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginTop: '15px' }}>
            <label>Сигма (σ): <strong>{sigma.toFixed(1)}</strong></label>
            <input
              type="range"
              min="0.5"
              max="5"
              step="0.1"
              value={sigma}
              onChange={(e) => setSigma(parseFloat(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      )}

      {filterType === 'median' && (
        <div style={{ background: '#676767', padding: '15px', borderRadius: '6px', marginBottom: '20px' }}>
          <div>
            <label>Размер окна: <strong>{medianSize} × {medianSize}</strong></label>
            <input
              type="range"
              min="3"
              max="15"
              step="2"
              value={medianSize}
              onChange={(e) => setMedianSize(parseInt(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      )}

      <div style={{ textAlign: 'center', margin: '20px 0', minHeight: '300px' }}>
        {isLoading && <p style={{ color: '#aaa' }}>⏳ Происходит вычисление...</p>}
        {preview && (
          <img 
            src={preview} 
            alt="preview" 
            style={{ 
              maxWidth: '100%',
              maxHeight: '50vh', 
              border: '2px solid #444', 
              borderRadius: '4px' 
            }} 
          />
        )}
      </div>

      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button 
          onClick={handleApply}
          style={{ padding: '12px 28px', background: '#4CAF50', color: 'white', border: 'none', borderRadius: 5, fontSize: '16px' }}
        >
          Применить окончательно
        </button>
        <button 
          onClick={onClose}
          style={{ padding: '12px 28px', background: '#f44336', color: 'white', border: 'none', borderRadius: 5, fontSize: '16px' }}
        >
          Закрыть
        </button>
      </div>
    </div>
  );
};

export default FilteringPanel;