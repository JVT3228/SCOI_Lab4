import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const BinarizationPanel = ({ originalImage, onApply, onClose }) => {
  const [method, setMethod] = useState('Gavr');
  const [a, setA] = useState(15);
  const [k, setK] = useState(-0.2);
  const [alpha, setAlpha] = useState(0.5);
  const [preview, setPreview] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const methods = [
    { key: 'Gavr', name: 'Гаврилова' },
    { key: 'Osu', name: 'Отсу' },
    { key: 'Niblack', name: 'Ниблека' },
    { key: 'Sauvola', name: 'Сауволы' },
    { key: 'Happy_Wolf', name: 'Кристиана Вульфа' },
    { key: 'Bradley_Roth', name: 'Брэдли-Рота' },
  ];
  
  const isLocal = !['Gavr', 'Osu'].includes(method);

  const updatePreview = useCallback(async () => {
    if (!originalImage) return;
    setIsLoading(true);

    const payload = {
      image: originalImage,
      method: method,
      params: isLocal
        ? method === 'Happy_Wolf'
          ? { a, alpha }
          : { a, k }
        : {}   
    };

    try {
      const res = await axios.post('/api/binarize/', payload);
      setPreview(res.data.image);
    } catch (e) {
      console.error(e);
    }
    setIsLoading(false);
  }, [originalImage, method, a, k, alpha, isLocal]);

  const isFirstRender = React.useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(updatePreview, 250);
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
      position: 'fixed', top: 0, right: 0, width: '640px', height: '100vh',
      background: '#1e1e1e', borderLeft: '3px solid #333', padding: '20px',
      overflowY: 'auto', zIndex: 1000, boxShadow: '-4px 0 15px rgba(0,0,0,0.5)'
    }}>
      <h2 style={{ color: '#fff', textAlign: 'center' }}>Бинаризация изображений</h2>

      <select
        value={method}
        onChange={(e) => setMethod(e.target.value)}
        style={{ width: '100%', padding: '10px', marginBottom: '20px', fontSize: '16px' }}
      >
        {methods.map(m => (
          <option key={m.key} value={m.key}>{m.name}</option>
        ))}
      </select>
      
      {isLocal && (
        <div style={{ background: '#676767', padding: '15px', borderRadius: '6px', marginBottom: '20px' }}>
          <div>
            <label>Размер окна a: <strong>{a}</strong></label>
            <input
              type="range"
              min="1"
              max="55"
              step="2"
              value={a}
              onChange={(e) => setA(parseInt(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          {method === 'Happy_Wolf' ? (
            <div style={{ marginTop: '15px' }}>
              <label>Усиление alpha: <strong>{alpha.toFixed(2)}</strong></label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={alpha}
                onChange={(e) => setAlpha(parseFloat(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
          ) : (
            <div style={{ marginTop: '15px' }}>
              <label>Чувствительность k: <strong>{k.toFixed(2)}</strong></label>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.01"
                value={k}
                onChange={(e) => setK(parseFloat(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
          )}
        </div>
      )}

      {!isLocal && (
        <div style={{ 
          background: '#767676', padding: '15px', borderRadius: '6px', 
          color: '#000', textAlign: 'center', fontStyle: 'italic'
        }}>
          Тут могла быть ваша реклама (¬‿¬)
        </div>
      )}

      <div style={{ textAlign: 'center', margin: '20px 0', minHeight: '300px' }}>
        {isLoading && <p style={{ color: '#aaa' }}>⏳ Происходит вычисление...</p>}
        {preview && <img src={preview} alt="preview" style={{ maxWidth: '100%', border: '2px solid #444', borderRadius: '4px' }} />}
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

export default BinarizationPanel;