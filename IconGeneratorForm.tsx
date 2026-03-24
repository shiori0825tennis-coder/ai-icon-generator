import React, { useState, useRef, useEffect } from 'react';
import IconPreviewModal from './IconPreviewModal';
import SharedIconView from './SharedIconView';
import { trackEvent } from '../utils/analytics';

const measurementCanvas = document.createElement('canvas');
const measurementCtx = measurementCanvas.getContext('2d');

function calculateTextLayout(
  text: string, 
  baseFontSize: number, 
  maxWidth: number,
  selectedFont: string
): { lines: string[], finalFontSize: number } {
  if (!measurementCtx) return { lines: [text], finalFontSize: baseFontSize };

  const measure = (str: string, size: number) => {
    measurementCtx.font = `500 ${size}px "${selectedFont}", sans-serif`;
    return measurementCtx.measureText(str).width;
  };

  const lines = text.replace(/\r/g, '').split('\n');

  let currentSize = baseFontSize;
  while (currentSize > 10) {
    const maxLineWidth = Math.max(...lines.map(l => measure(l, currentSize)));
    if (maxLineWidth <= maxWidth) break;
    currentSize -= 1;
  }

  return { lines, finalFontSize: currentSize };
}

const IconGeneratorForm: React.FC = () => {
  const [listenerNames, setListenerNames] = useState<string>('');
  const [selectedFont, setSelectedFont] = useState<string>('Kiwi Maru');
  const [selectedColor, setSelectedColor] = useState<'bordered_white'|'solid_fcfcfc'|'solid_313131'>('bordered_white');
  const [namePosition, setNamePosition] = useState<'top'|'bottom'>('top');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  
  const [generatedIcons, setGeneratedIcons] = useState<{name: string, dataUrl: string}[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [publishedIcons, setPublishedIcons] = useState<{name: string, dataUrl: string}[] | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('q') || params.get('ref') || params.get('source');
    
    let sourceLabel = 'リンク/SNS等(直接)';
    let bannerId: string | undefined = undefined;

    if (ref) {
      // バナーA〜Eの判定 (例: ref=bannerA)
      if (ref.startsWith('banner')) {
        const id = ref.replace('banner', '').toUpperCase(); // "A", "B" etc.
        if (['A', 'B', 'C', 'D', 'E'].includes(id)) {
          bannerId = id;
          sessionStorage.setItem('ai_icon_banner_id', id);
          sourceLabel = `バナー${id}からのアクセス`;
        } else if (ref === 'banner') {
          sourceLabel = 'バナーからのアクセス';
        }
      } else if (ref === 'url') {
        sourceLabel = 'URLからのアクセス';
      } else {
        sourceLabel = `その他 (${ref})`;
      }
    }
    
    trackEvent('pageView', { source: sourceLabel, bannerId });
  }, []);

  const resetAllState = () => {
    setUploadedImage(null);
    setListenerNames('');
    setSelectedFont('Kiwi Maru');
    setSelectedColor('bordered_white');
    setNamePosition('top');
    setGeneratedIcons([]);
    setIsModalOpen(false);
    setPublishedIcons(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setListenerNames(e.target.value);
    if (e.target.value.trim().length > 0) {
      trackEvent('nameInput');
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        trackEvent('errorUpload');
        alert('画像ファイルを選択してください');
        return;
      }
      trackEvent('imageUpload');
      const reader = new FileReader();
      reader.onerror = () => trackEvent('errorUpload');
      reader.onload = (event) => {
        setUploadedImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const generateSingleIcon = async (name: string, uploadedImageSrc: string, color: string, position: string): Promise<string> => {
    const img = new Image();
    img.src = uploadedImageSrc;
    try {
      await new Promise((resolve, reject) => { 
        img.onload = () => resolve(true); 
        img.onerror = () => reject(new Error('Image render error'));
      });
    } catch (e) {
      trackEvent('errorGenerate');
      return '';
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      trackEvent('errorGenerate');
      return '';
    }

    const size = 500;
    canvas.width = size;
    canvas.height = size;

    ctx.clearRect(0, 0, size, size);

    // 画像を正方形の中央に切り抜いて(cover)描画
    const scale = Math.max(size / img.width, size / img.height);
    const x = (size / 2) - (img.width / 2) * scale;
    const y = (size / 2) - (img.height / 2) * scale;
    ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

    // 名前が空の場合はプレースホルダー文字列を描画
    const isPlaceholder = name.trim() === '';
    const textToDraw = isPlaceholder ? 'リスナー名' : name;

    const len = textToDraw.length;
    let baseFontSize = 24;
    if (len <= 5) baseFontSize = 34;
    else if (len <= 9) baseFontSize = 28;
    
    // 300pxプレビューに対する500pxの比率でフォントサイズを拡大
    baseFontSize = baseFontSize * (500 / 300);

    const maxWidth = size * 0.75;
    const { lines, finalFontSize } = calculateTextLayout(textToDraw, baseFontSize, maxWidth, selectedFont);

    ctx.font = `500 ${finalFontSize}px "${selectedFont}", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // 背景の大きさに合わせて位置を上下に調整。円形で見切れないよう内側(18%)にマージン
    const textX = size / 2;
    const safeMargin = size * 0.18; 
    const centerY = position === 'top' ? safeMargin : (size - safeMargin);
    const lineHeight = finalFontSize * 1.3; // 詰まりすぎないよう行間1.3倍に調整

    const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

    let textColor = '#FFFFFF';
    let hasStroke = false;
    let strokeColor = '#9B9B9B';

    if (color === 'bordered_white') {
        textColor = '#FFFFFF';
        hasStroke = true;
    } else if (color === 'solid_fcfcfc') {
        textColor = '#FCFCFC';
    } else {
        textColor = '#313131';
    }

    lines.forEach((line, index) => {
        const lineY = startY + index * lineHeight;
        if (hasStroke) {
            ctx.lineWidth = Math.max(2, finalFontSize * 0.2);
            ctx.strokeStyle = strokeColor;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            if (isPlaceholder) ctx.globalAlpha = 0.4;
            ctx.strokeText(line, textX, lineY);
            if (isPlaceholder) ctx.globalAlpha = 1.0;
        }
        ctx.fillStyle = textColor;
        if (isPlaceholder) ctx.globalAlpha = 0.4;
        ctx.fillText(line, textX, lineY);
        if (isPlaceholder) ctx.globalAlpha = 1.0;
    });

    return canvas.toDataURL('image/png');
  };

  const generateIcons = async () => {
    if (!uploadedImage || !listenerNames.trim()) return;

    setIsGenerating(true);
    const names = listenerNames.split('\n').filter(n => n.trim() !== '');
    const newIcons: {name: string, dataUrl: string}[] = [];

    let generatedCount = 0;
    for (const name of names) {
      const dataUrl = await generateSingleIcon(name, uploadedImage, selectedColor, namePosition);
      if (dataUrl) {
        newIcons.push({ name, dataUrl });
        generatedCount++;
      }
    }

    if (generatedCount > 0) {
      trackEvent('generateClick', { font: selectedFont });
    }

    setGeneratedIcons(newIcons);
    setIsModalOpen(true);
    setIsGenerating(false);
  };

  if (publishedIcons) {
    return (
      <SharedIconView 
        icons={publishedIcons} 
        onBack={resetAllState} 
      />
    );
  }

  return (
    <div className="container">
      <div className="card">
        <div className="card-header">
          <h1>名前入りアイコン一括作成</h1>
          <p>画像＋名前で一括作成</p>
        </div>
        <div className="form-container">
      {/* Upload Area */}
      <div 
        className="upload-area" 
        onClick={!uploadedImage ? handleUploadClick : undefined}
        style={{ 
          cursor: uploadedImage ? 'default' : 'pointer', 
          border: uploadedImage ? 'none' : '2px dashed #d1d5db', 
          width: '100%', 
          maxWidth: '300px', 
          height: '300px', 
          margin: '0 auto', 
          position: 'relative',
          borderRadius: '12px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          backgroundColor: uploadedImage ? 'transparent' : '#ffffff'
        }}
      >
        {uploadedImage ? (
          <>
            <img src={uploadedImage} alt="Uploaded" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <button 
              className="change-image-btn" 
              onClick={handleUploadClick} 
              title="画像を変更する" 
              style={{ position: 'absolute', top: '8px', right: '8px', zIndex: 10, background: 'rgba(255,255,255,0.85)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
            >
               <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4b5563" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                 <polyline points="23 4 23 10 17 10"></polyline>
                 <polyline points="1 20 1 14 7 14"></polyline>
                 <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
               </svg>
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#9ca3af' }}>
            <svg className="upload-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="upload-text">ここに画像を選択</span>
          </div>
        )}

        {/* 共通の「リスナー名が入る」テキストオーバーレイ */}
        <div style={{ 
           position: 'absolute', 
           left: 0, 
           right: 0, 
           pointerEvents: 'none',
           top: namePosition === 'top' ? '54px' : 'auto', 
           bottom: namePosition === 'bottom' ? '54px' : 'auto', 
           transform: namePosition === 'top' ? 'translateY(-50%)' : 'translateY(50%)',
           textAlign: 'center',
           fontFamily: `"${selectedFont}", sans-serif`,
           fontWeight: '500',
           fontSize: '28px',
           color: selectedColor === 'solid_313131' ? '#313131' : (selectedColor === 'solid_fcfcfc' ? '#FCFCFC' : '#FFFFFF'),
           WebkitTextStroke: selectedColor === 'bordered_white' ? '5px #9B9B9B' : '0px',
           paintOrder: 'stroke fill'
         }}>
           リスナー名が入る
        </div>
        <input 
          type="file" 
          ref={fileInputRef} 
          style={{ display: 'none' }} 
          accept="image/*"
          onChange={handleImageUpload}
        />
      </div>

      <div className="divider" />

      {/* Listener Names Input */}
      <div className="input-group">
        <label className="input-label">名前を1行ずつ入力してください</label>
        <textarea
          className="input-field"
          placeholder="例）&#10;あすか&#10;ゆうか&#10;りおん"
          value={listenerNames}
          onChange={handleNameChange}
        />
      </div>

      <div className="divider" />

      {/* Font Select */}
      <div className="input-group">
        <label className="input-label">文字</label>
        <div className="font-select-wrapper">
          <select 
            value={selectedFont} 
            onChange={(e) => setSelectedFont(e.target.value)}
            onClick={() => trackEvent('fontOpened')}
            className="font-select"
            style={{ fontFamily: `"${selectedFont}", sans-serif` }}
          >
            <option value="Kiwi Maru" style={{ fontFamily: '"Kiwi Maru", serif' }}>Kiwi Maru</option>
            <option value="Noto Sans JP" style={{ fontFamily: '"Noto Sans JP", sans-serif' }}>Noto Sans JP</option>
            <option value="Zen Maru Gothic" style={{ fontFamily: '"Zen Maru Gothic", sans-serif' }}>Zen Maru Gothic</option>
            <option value="Kaisei Decol" style={{ fontFamily: '"Kaisei Decol", serif' }}>Kaisei Decol</option>
            <option value="Yomogi" style={{ fontFamily: '"Yomogi", cursive' }}>Yomogi</option>
          </select>
        </div>
      </div>

      <div className="divider" />

      {/* Color Picker */}
      <div className="input-group">
        <label className="input-label">カラー</label>
        <div className="color-picker">
          <div 
            className={`color-option ${selectedColor === 'bordered_white' ? 'selected' : ''}`} 
            onClick={() => setSelectedColor('bordered_white')} 
            style={{ backgroundColor: '#FFFFFF', border: '2px solid #9B9B9B', boxSizing: 'border-box' }}
          />
          <div 
            className={`color-option ${selectedColor === 'solid_fcfcfc' ? 'selected' : ''}`} 
            onClick={() => setSelectedColor('solid_fcfcfc')} 
            style={{ backgroundColor: '#FCFCFC', border: '1px solid #d1d5db', boxSizing: 'border-box' }}
          />
          <div 
            className={`color-option ${selectedColor === 'solid_313131' ? 'selected' : ''}`} 
            onClick={() => setSelectedColor('solid_313131')} 
            style={{ backgroundColor: '#313131', boxSizing: 'border-box' }}
          />
        </div>
      </div>

      {/* Position Toggle */}
      <div className="input-group">
        <label className="input-label">名前位置</label>
        <div className="position-toggle">
          <button 
            className={`position-btn ${namePosition === 'top' ? 'active' : ''}`}
            onClick={() => setNamePosition('top')}
          >
            上
          </button>
          <button 
            className={`position-btn ${namePosition === 'bottom' ? 'active' : ''}`}
            onClick={() => setNamePosition('bottom')}
          >
            下
          </button>
        </div>
      </div>



      {/* Submit Button */}
      <button 
        className="submit-button" 
        onClick={generateIcons}
        disabled={!uploadedImage || !listenerNames.trim() || isGenerating}
      >
        {isGenerating ? '作成中...' : 'アイコン作成'}
      </button>

      {isModalOpen && (
        <IconPreviewModal 
          initialIcons={generatedIcons} 
          onClose={() => setIsModalOpen(false)} 
          regenerateIcon={async (name: string) => {
            if (!uploadedImage) return '';
            return await generateSingleIcon(name, uploadedImage, selectedColor, namePosition);
          }}
          onVisitUrl={(finalIcons) => {
            setIsModalOpen(false);
            setPublishedIcons(finalIcons);
          }}
          selectedFont={selectedFont}
          selectedColor={selectedColor}
          namePosition={namePosition}
        />
      )}
        </div>
      </div>
    </div>
  );
};

export default IconGeneratorForm;
