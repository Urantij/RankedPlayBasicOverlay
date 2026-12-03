// ЭТО ВСЁ ВАЙБ КОД, Я НЕ ДЕЛАЛ НИ ЧО

let scoreHistory = [];
let lastRecordTime = 0;

let animationFrameId = null; 

function formatPeak(num) {
    const sign = num > 0 ? '+' : (num < 0 ? '-' : '');
    const abs = Math.abs(Math.round(num));
    if (abs >= 1000000) return sign + (abs / 1000000).toFixed(2) + 'M';
    if (abs >= 1000) return sign + (abs / 1000).toFixed(1) + 'k';
    return sign + abs;
}

export function storeScoreDiff(diffs) {
    scoreHistory = diffs;
}

// 1. Вызывать во время игры для записи очков
export function recordScoreDiff(diff) {
    const now = Date.now();
    if (now - lastRecordTime >= 300) {
        scoreHistory.push(diff);
        lastRecordTime = now;
    }
}

// 2. Вызывать при старте новой карты / сбросе
export function resetScoreGraph() {
    scoreHistory = [];
    lastRecordTime = 0;
    hideScoreGraph();
}

// 3. Вызывать на экране результатов для отрисовки
export function showScoreGraph(durationMs = 1000) {
    const widget = document.getElementById('diff-widget');
    const canvas = document.getElementById('diffCanvas');
    if (!widget || !canvas || scoreHistory.length < 2) return;

    // Останавливаем предыдущую анимацию, если она еще идет
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }

    widget.classList.add('visible');

    // Считываем цвета из CSS-переменных
    const styles = getComputedStyle(widget);
    const colors = {
        posLine: styles.getPropertyValue('--graph-pos-line').trim() || '#4facfe',
        posFill: styles.getPropertyValue('--graph-pos-fill').trim() || 'rgba(79, 172, 254, 0.45)',
        posText: styles.getPropertyValue('--graph-pos-text').trim() || '#80c4ff',
        negLine: styles.getPropertyValue('--graph-neg-line').trim() || '#ff5e62',
        negFill: styles.getPropertyValue('--graph-neg-fill').trim() || 'rgba(255, 94, 98, 0.45)',
        negText: styles.getPropertyValue('--graph-neg-text').trim() || '#ff8a8d',
        zeroLine: styles.getPropertyValue('--graph-zero-line').trim() || 'rgba(255, 255, 255, 0.2)',
        peakDot: styles.getPropertyValue('--graph-peak-dot').trim() || '#ffffff'
    };

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const midY = height / 2;

    let peakVal = 0;
    let peakIdx = 0;
    scoreHistory.forEach((val, i) => {
        if (Math.abs(val) > Math.abs(peakVal)) {
            peakVal = val;
            peakIdx = i;
        }
    });

    const maxAbs = Math.max(Math.abs(peakVal), 1000);
    const usableHalfHeight = midY - 22;
    const getY = (val) => midY - (val / maxAbs) * usableHalfHeight;
    const getX = (idx) => (idx / (scoreHistory.length - 1)) * width;

    const peakX = getX(peakIdx);
    const peakY = getY(peakVal);
    let startTime = null;

    function animate(timestamp) {
        // Защита: если историю очистили во время анимации — выходим
        if (scoreHistory.length < 2) return;

        if (!startTime) startTime = timestamp;
        const elapsed = timestamp - startTime;
        const rawProgress = Math.min(elapsed / durationMs, 1);
        const progress = 1 - Math.pow(1 - rawProgress, 3);

        ctx.clearRect(0, 0, width, height);

        // Центральная линия (0)
        ctx.beginPath();
        ctx.strokeStyle = colors.zeroLine;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.moveTo(0, midY);
        ctx.lineTo(width, midY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Обрезка слева направо
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width * progress, height);
        ctx.clip();

        // Заливка
        ctx.beginPath();
        ctx.moveTo(0, midY);
        scoreHistory.forEach((val, i) => ctx.lineTo(getX(i), getY(val)));
        ctx.lineTo(width, midY);
        ctx.closePath();

        const fillGrad = ctx.createLinearGradient(0, 0, 0, height);
        fillGrad.addColorStop(0, colors.posFill);
        fillGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
        fillGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
        fillGrad.addColorStop(1, colors.negFill);
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // Линия графика
        ctx.beginPath();
        scoreHistory.forEach((val, i) => {
            if (i === 0) ctx.moveTo(getX(i), getY(val));
            else ctx.lineTo(getX(i), getY(val));
        });

        const lineGrad = ctx.createLinearGradient(0, 0, 0, height);
        lineGrad.addColorStop(0, colors.posLine);
        lineGrad.addColorStop(0.499, colors.posLine);
        lineGrad.addColorStop(0.501, colors.negLine);
        lineGrad.addColorStop(1, colors.negLine);

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();

        // Пиковая точка и цифра
        if (width * progress >= peakX) {
            const isPositive = peakVal >= 0;
            const label = formatPeak(peakVal);

            ctx.beginPath();
            ctx.arc(peakX, peakY, 4, 0, Math.PI * 2);
            ctx.fillStyle = colors.peakDot;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = isPositive ? colors.posLine : colors.negLine;
            ctx.stroke();

            ctx.font = 'bold 12px sans-serif';
            const textWidth = ctx.measureText(label).width;
            let textX = peakX;
            if (textX - textWidth / 2 < 4) textX = textWidth / 2 + 4;
            if (textX + textWidth / 2 > width - 4) textX = width - textWidth / 2 - 4;

            const textY = isPositive ? peakY - 9 : peakY + 18;
            ctx.textAlign = 'center';
            ctx.fillStyle = isPositive ? colors.posText : colors.negText;
            ctx.fillText(label, textX, textY);
        }

        // Бегущий курсор на кончике
        const exactIdx = progress * (scoreHistory.length - 1);
        const lowIdx = Math.floor(exactIdx);
        const highIdx = Math.min(lowIdx + 1, scoreHistory.length - 1);
        const weight = exactIdx - lowIdx;
        const currentVal = scoreHistory[lowIdx] * (1 - weight) + scoreHistory[highIdx] * weight;

        ctx.beginPath();
        ctx.arc(width * progress, getY(currentVal), 3.5, 0, Math.PI * 2);
        ctx.fillStyle = currentVal >= 0 ? colors.posText : colors.negText;
        ctx.fill();

        if (rawProgress < 1) {
            animationFrameId = requestAnimationFrame(animate);
        } else {
            animationFrameId = null;
        }
    }

    animationFrameId = requestAnimationFrame(animate);
}

// 4. Скрыть график
export function hideScoreGraph() {
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }

    const widget = document.getElementById('diff-widget');
    if (widget) widget.classList.remove('visible');

    const canvas = document.getElementById('diffCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}
