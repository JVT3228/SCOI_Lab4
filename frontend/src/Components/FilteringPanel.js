import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const FilteringPanel = ({ originalImage, onApply, onClose }) => {
  const [filterType, setFilterType] = useState('linear');
  const [kernelHeight, setKernelHeight] = useState(13);   
  const [kernelWidth, setKernelWidth] = useState(13);     
  const [sigma, setSigma] = useState(3.0);
  const [medianHeight, setMedianHeight] = useState(5);
  const [medianWidth, setMedianWidth] = useState(5);

  const [preview, setPreview] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const makeOdd = (num) => {
    num = parseInt(num) || 3;
    if (num < 3) return 3;
    return num % 2 === 0 ? num + 1 : num;
  };

  const updatePreview = useCallback(async () => {
    if (!originalImage) return;
    setIsLoading(true);

    const h = filterType === 'linear' ? kernelHeight : medianHeight;
    const w = filterType === 'linear' ? kernelWidth : medianWidth;

    const finalH = makeOdd(h);
    const finalW = makeOdd(w);

    let params = {};
    if (filterType === 'linear') {
      params = { height: finalH, width: finalW, sigma };
    } else {
      params = { height: finalH, width: finalW };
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
  }, [originalImage, filterType, kernelHeight, kernelWidth, sigma, medianHeight, medianWidth]);

  useEffect(() => {
    const timer = setTimeout(updatePreview, 350);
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
      position: 'fixed', top: 0, right: 0, width: '700px', height: '100vh',
      background: '#1e1e1e', borderLeft: '3px solid #333', padding: '20px',
      overflowY: 'auto', zIndex: 1000, boxShadow: '-4px 0 15px rgba(0,0,0,0.5)'
    }}>
      <h2 style={{ color: '#fff', textAlign: 'center' }}>Фильтрация изображения</h2>

      <select
        value={filterType}
        onChange={(e) => setFilterType(e.target.value)}
        style={{ width: '100%', padding: '10px', marginBottom: '20px', fontSize: '16px' }}
      >
        <option value="linear">Линейная</option>
        <option value="median">Медианная</option>
      </select>

      {filterType === 'linear' && (
        <div style={{ background: '#676767', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
          <div style={{ marginBottom: '15px' }}>
            <label>Размер ядра (высота × ширина, нечётные):</label>
            <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
              <input
                type="number"
                min="3"
                value={kernelHeight}
                onChange={(e) => setKernelHeight(e.target.value)}
                style={{ flex: 1, padding: '10px', fontSize: '16px' }}
              />
              <span style={{ alignSelf: 'center', color: '#ccc', fontSize: '18px' }}>×</span>
              <input
                type="number"
                min="3"
                value={kernelWidth}
                onChange={(e) => setKernelWidth(e.target.value)}
                style={{ flex: 1, padding: '10px', fontSize: '16px' }}
              />
            </div>
            <strong style={{ color: '#fff', display: 'block', marginTop: '8px' }}>
              {makeOdd(kernelHeight)} × {makeOdd(kernelWidth)}
            </strong>
            <small style={{ color: '#aaa' }}>
              Можно вводить любые числа, они всё равно автоматически станут нечётными
            </small>
          </div>

          <div>
            <label>Сигма (σ): <strong>{sigma.toFixed(1)}</strong></label>
            <input
              type="range"
              min="0.5"
              max="10"
              step="0.1"
              value={sigma}
              onChange={(e) => setSigma(parseFloat(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      )}

      {filterType === 'median' && (
        <div style={{ background: '#2a2a2a', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
          <div>
            <label>Размер окна (высота × ширина, нечётные):</label>
            <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
              <input
                type="number"
                min="3"
                value={medianHeight}
                onChange={(e) => setMedianHeight(e.target.value)}
                style={{ flex: 1, padding: '10px', fontSize: '16px' }}
              />
              <span style={{ alignSelf: 'center', color: '#ccc', fontSize: '18px' }}>×</span>
              <input
                type="number"
                min="3"
                value={medianWidth}
                onChange={(e) => setMedianWidth(e.target.value)}
                style={{ flex: 1, padding: '10px', fontSize: '16px' }}
              />
            </div>
            <strong style={{ color: '#fff', display: 'block', marginTop: '8px' }}>
              {makeOdd(medianHeight)} × {makeOdd(medianWidth)}
            </strong>
            <small style={{ color: '#aaa' }}>Можно вводить любые числа</small>
          </div>
        </div>
      )}

      <div style={{ textAlign: 'center', margin: '20px 0', minHeight: '320px' }}>
        {isLoading && <p style={{ color: '#aaa' }}>⏳ Вычисление фильтра...</p>}
        {preview && (
          <img 
            src={preview} 
            alt="preview" 
            style={{ maxWidth: '100%', maxHeight: '55vh', border: '2px solid #444', borderRadius: '6px' }} 
          />
        )}
      </div>

      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button 
          onClick={handleApply}
          style={{ padding: '12px 32px', background: '#4CAF50', color: 'white', border: 'none', borderRadius: 6, fontSize: '16px' }}
        >
          Применить окончательно
        </button>
        <button 
          onClick={onClose}
          style={{ padding: '12px 32px', background: '#f44336', color: 'white', border: 'none', borderRadius: 6, fontSize: '16px' }}
        >
          Закрыть
        </button>
      </div>
    </div>
  );
};

export default FilteringPanel;