import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import DropZone from './Components/DropZone';
import LayerList from './Components/LayerList';
import CompositeCanvas from './Components/CompositeCanvas';
import CurveEditor from './Components/CurveEditor';
import BinarizationPanel from './Components/BinarizationPanel';
import FilteringPanel from './Components/FilteringPanel';
import './App.css';

function App() {
  const [layers, setLayers] = useState([]);
  const [compositeImage, setCompositeImage] = useState('');
  const [originalComposite, setOriginalComposite] = useState('');
  const [previewImage, setPreviewImage] = useState('');
  const [lut, setLUT] = useState(Array.from({ length: 256 }, (_, i) => i));
  const [showGradationPanel, setShowGradationPanel] = useState(false);
  const [histOriginal, setHistOriginal] = useState('');
  const [histPreview, setHistPreview] = useState('');
  const [fileName, setFileName] = useState('result.png');
  const [showBinarizationPanel, setShowBinarizationPanel] = useState(false);
  const [showFilteringPanel, setShowFilteringPanel] = useState(false);

  const updateComposite = useCallback(async () => {
    if (layers.length === 0) {
      setCompositeImage('');
      setOriginalComposite('');
      setPreviewImage('');
      return;
    }
    const payload = {
      layers: layers.map(l => ({
        image: l.dataURL,
        blendMode: l.blendMode,
        opacity: l.opacity,
        offsetX: l.offsetX,
        offsetY: l.offsetY,
        stretch: l.stretch,
        channels: l.channels
      }))
    };
    try {
      const res = await axios.post('/api/composite/', payload);
      setCompositeImage(res.data.image);
      setOriginalComposite(res.data.image);
      setPreviewImage(res.data.image);
    } catch (err) {
      console.error('Composite error:', err);
    }
  }, [layers]);

  useEffect(() => {
    updateComposite();
  }, [updateComposite]);


  const updateLive = useCallback(async () => {
    if (!originalComposite) return;

    try {
      const res = await axios.post('/api/gradation/', {
        image: originalComposite,
        lut: lut
      });
      setPreviewImage(res.data.image);
    } catch (e) { console.error(e); }

    try {
      const [origRes, prevRes] = await Promise.all([
        axios.post('/api/histogram/', { image: originalComposite }),
        axios.post('/api/histogram/', { image: previewImage || originalComposite })
      ]);
      setHistOriginal(origRes.data.histogram);
      setHistPreview(prevRes.data.histogram);
    } catch (e) { console.error(e); }
  }, [originalComposite, lut, previewImage]);

  useEffect(() => {
    if (showGradationPanel) {
      const timer = setTimeout(updateLive, 80);
      return () => clearTimeout(timer);
    }
  }, [lut, updateLive, showGradationPanel]);

  const addLayer = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataURL = e.target.result;
      const img = new Image();
      img.onload = () => {
        const newLayer = {
          id: Date.now(),
          dataURL: dataURL,
          blendMode: 'normal',
          opacity: 1.0,
          offsetX: 0,
          offsetY: 0,
          stretch: false,
          channels: { r: true, g: true, b: true },
          width: img.width,
          height: img.height
        };
        setLayers(prev => [...prev, newLayer]);
      };
      img.src = dataURL;
    };
    reader.readAsDataURL(file);
  };

  const updateLayer = (id, key, value) => {
    setLayers(prev => prev.map(layer =>
      layer.id === id ? { ...layer, [key]: value } : layer
    ));
  };

  const removeLayer = (id) => {
    setLayers(prev => prev.filter(layer => layer.id !== id));
  };

  const reorderLayers = (newLayers) => {
    setLayers(newLayers);
  };

  const saveImage = () => {
    if (!compositeImage) return;
    let name = fileName.trim();
    if (name && !name.match(/\.(png|jpg|jpeg)$/i)) name += '.png';
    const link = document.createElement('a');
    link.download = name || 'result.png';
    link.href = compositeImage;
    link.click();
  };

  return (
    <div style={{ display: 'flex', padding: '20px', gap: '20px' }}>

      <div style={{ width: '350px' }}>
        <DropZone onFile={addLayer} />
        <LayerList
          layers={layers}
          onUpdate={updateLayer}
          onRemove={removeLayer}
          onReorder={reorderLayers}
        />
      </div>

      <div style={{ flex: 1 }}>
        <CompositeCanvas image={showGradationPanel ? previewImage : compositeImage} />

        <div style={{
          marginTop: '20px',
          padding: '15px',
          borderTop: '1px solid #ddd',
          display: 'flex',
          gap: '10px',
          alignItems: 'center'
        }}>
          <label htmlFor="filename">Имя файла:</label>
          <input
            id="filename"
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="result.png"
            style={{ flex: 1, padding: '8px' }}
          />
          <button
            onClick={saveImage}
            disabled={!compositeImage}
            style={{ padding: '8px 16px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px' }}
          >
            Сохранить
          </button>
          <button
            onClick={() => setShowGradationPanel(true)}
            style={{ padding: '8px 16px', backgroundColor: '#2196F3', color: 'white', border: 'none', borderRadius: '4px' }}
          >
            Градационные преобразования
          </button>
          <button
            onClick={() => setShowBinarizationPanel(true)}
            style={{ padding: '8px 16px', backgroundColor: '#FF9800', color: 'white', border: 'none', borderRadius: '4px' }}
          >
            Бинаризация
          </button>
          <button 
            onClick={() => setShowFilteringPanel(true)} 
            style={{ padding: '8px 16px', backgroundColor: '#4f0f71', color: 'white', border: 'none', borderRadius: '4px' }}>
            Фильтрация
          </button>
        </div>
      </div>

      {showGradationPanel && (
        <div style={{
          position: 'fixed',
          top: 0,
          right: 0,
          width: '640px',
          height: '100vh',
          background: '#1e1e1e',
          borderLeft: '3px solid #333',
          padding: '20px',
          overflowY: 'auto',
          zIndex: 1000,
          boxShadow: '-4px 0 15px rgba(0,0,0,0.5)'
        }}>
          <h2 style={{ color: '#fff', textAlign: 'center' }}>Градационные преобразования</h2>

          <CurveEditor onLUTChange={setLUT} />

          <div style={{ marginTop: 25, display: 'flex', gap: 20, justifyContent: 'center' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: '#aaa', fontSize: '13px', marginBottom: 4 }}>Оригинал</div>
              {histOriginal && <img src={histOriginal} alt="orig" style={{ width: 256, border: '1px solid #444', borderRadius: 4 }} />}
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: '#aaa', fontSize: '13px', marginBottom: 4 }}>После преобразования</div>
              {histPreview && <img src={histPreview} alt="preview" style={{ width: 256, border: '1px solid #444', borderRadius: 4 }} />}
            </div>
          </div>

          <div style={{ marginTop: 30, display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                setCompositeImage(previewImage);
                setOriginalComposite(previewImage);
                alert('Преобразование применено!');
              }}
              style={{ padding: '12px 24px', background: '#4CAF50', color: 'white', border: 'none', borderRadius: 4 }}
            >
              Применить окончательно
            </button>

            <button
              onClick={() => {
                setPreviewImage(originalComposite);
                setLUT(Array.from({ length: 256 }, (_, i) => i));
              }}
              style={{ padding: '12px 24px', background: '#f44336', color: 'white', border: 'none', borderRadius: 4 }}
            >
              Сбросить
            </button>

            <button
              onClick={() => {
                setShowGradationPanel(false); 
              }}
              style={{ padding: '12px 24px', background: '#666', color: 'white', border: 'none', borderRadius: 4 }}
            >
              Закрыть панель
            </button>
          </div>
        </div>
      )}

      {showBinarizationPanel && (
        <BinarizationPanel
          originalImage={originalComposite}
          onApply={(newImage) => {
            setCompositeImage(newImage);
            setOriginalComposite(newImage);
            setShowBinarizationPanel(false);
          }}
          onClose={() => setShowBinarizationPanel(false)}
        />
      )}

      {showFilteringPanel && (
        <FilteringPanel
          originalImage={originalComposite}
          onApply={(newImage) => {
            setCompositeImage(newImage);
            setOriginalComposite(newImage);
            setShowFilteringPanel(false);
          }}
          onClose={() => setShowFilteringPanel(false)}
        />
      )}
    </div>
  );
}

export default App;