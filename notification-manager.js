// notification-manager.js
// Quản lý thông báo đẩy flashcard Hàn-Việt

class NotificationManager {
    constructor() {
        this.notificationTimeout = null;
        this.isRunning = false;
        this.currentIndex = 0;
        this.pairs = [];
        this.intervalSeconds = 70;
        this.showKoreanFirst = false;
        this.permission = Notification.permission || 'default';
        this.init();
    }

    init() {
        if (!('Notification' in window)) {
            console.warn('Trình duyệt không hỗ trợ Notification');
            return;
        }
        if (this.permission === 'default') {
            this.requestPermission();
        }
    }

    async requestPermission() {
        try {
            this.permission = await Notification.requestPermission();
            return this.permission === 'granted';
        } catch (err) {
            console.error('Lỗi request permission:', err);
            return false;
        }
    }

    setPairs(pairs) {
        if (!Array.isArray(pairs) || pairs.length === 0) return false;
        this.pairs = pairs;
        this.currentIndex = 0;
        return true;
    }

    setIntervalSeconds(seconds) {
        if (seconds >= 10 && seconds <= 600) this.intervalSeconds = seconds;
    }

    setShowKoreanFirst(value) {
        this.showKoreanFirst = !!value;
    }

    start() {
        if (this.isRunning) return false;
        if (this.pairs.length === 0) {
            alert('Chưa có dữ liệu câu để thông báo!');
            return false;
        }
        if (this.permission !== 'granted') {
            alert('Cần quyền thông báo. Vui lòng cho phép!');
            this.requestPermission();
            return false;
        }
        this.isRunning = true;
        this.currentIndex = 0;
        this.showNext();
        return true;
    }

    stop() {
        this.isRunning = false;
        if (this.notificationTimeout) {
            clearTimeout(this.notificationTimeout);
            this.notificationTimeout = null;
        }
    }

    showNext() {
        if (!this.isRunning) return;

        const totalSteps = this.pairs.length * 2;
        if (this.currentIndex >= totalSteps) {
            this.stop();
            this.showCompletionNotification();
            return;
        }

        const pairIndex = Math.floor(this.currentIndex / 2);
        const isFirstPart = (this.currentIndex % 2 === 0);
        const showKorean = isFirstPart ? this.showKoreanFirst : !this.showKoreanFirst;

        const pair = this.pairs[pairIndex];
        const text = showKorean ? pair.kr : pair.vi;
        const langLabel = showKorean ? '🇰🇷 Tiếng Hàn' : '🇻🇳 Tiếng Việt';
        const sentenceNum = pairIndex + 1;

        const title = `${langLabel} - Câu ${sentenceNum}`;
        let body = text.length > 120 ? text.slice(0, 117) + '...' : text;
        body = `(\( {sentenceNum}/ \){this.pairs.length}) ${body}`;

        this.showOne(title, body, showKorean, pairIndex);

        this.currentIndex++;
        this.notificationTimeout = setTimeout(() => this.showNext(), this.intervalSeconds * 1000);
    }

    showOne(title, body, isKorean, sentenceIndex) {
        if (this.permission !== 'granted') return;

        const icon = isKorean 
            ? 'https://img.icons8.com/color/96/south-korea.png'
            : 'https://img.icons8.com/color/96/vietnam-circular.png';

        const notif = new Notification(title, {
            body,
            icon,
            tag: `korean-learn-\( {sentenceIndex}- \){isKorean ? 'kr' : 'vi'}`,
            requireInteraction: false,
            silent: false
        });

        notif.onclick = () => {
            window.focus();
            notif.close();
            if (typeof window.scrollToSentence === 'function') {
                window.scrollToSentence(sentenceIndex);
            }
        };

        setTimeout(() => notif.close(), 12000);
    }

    showCompletionNotification() {
        if (this.permission !== 'granted') return;
        new Notification('🎉 Hoàn thành vòng ôn tập!', {
            body: 'Bạn đã xem hết tất cả câu. Chúc học tốt!',
            icon: 'https://img.icons8.com/color/96/south-korea.png',
            tag: 'korean-complete'
        });
    }

    getStatus() {
        const currentPair = Math.floor(this.currentIndex / 2) + 1;
        const isKoreanTurn = (this.currentIndex % 2 === 0) ? this.showKoreanFirst : !this.showKoreanFirst;
        const langNow = isKoreanTurn ? '🇰🇷 Hàn' : '🇻🇳 Việt';

        return {
            isRunning: this.isRunning,
            currentPair: this.isRunning ? currentPair : 0,
            total: this.pairs.length,
            langTurn: langNow,
            seconds: this.intervalSeconds,
            permission: this.permission
        };
    }
}

// Các hàm giao tiếp với HTML
window.NotificationManager = NotificationManager;

let notificationManager = null;

function initNotificationManager() {
    if (!notificationManager) notificationManager = new NotificationManager();
    return notificationManager;
}

function startPushNotifications() {
    if (!window.originalPairs || !window.originalPairs.length) {
        alert('Vui lòng nhấn "Tạo Giao Diện Học" trước!');
        return;
    }

    const mgr = initNotificationManager();
    const sec = parseInt(document.getElementById('notificationTime')?.value) || 70;
    const krFirst = document.getElementById('koreanFirstToggle')?.checked ?? false;

    mgr.setIntervalSeconds(sec);
    mgr.setShowKoreanFirst(krFirst);
    mgr.setPairs(window.originalPairs);

    if (mgr.start()) {
        updateNotificationUI(true);
        updateNotificationStatus();
        setInterval(updateNotificationStatus, 4000);
    }
}

function stopPushNotifications() {
    if (notificationManager) {
        notificationManager.stop();
        updateNotificationUI(false);
        updateNotificationStatus();
    }
}

function testNotification() {
    const mgr = initNotificationManager();
    if (mgr.permission !== 'granted') {
        mgr.requestPermission().then(granted => {
            if (granted) testNotification();
        });
        return;
    }
    mgr.showOne(
        '🧪 Test Học Tiếng Hàn',
        'Thông báo hoạt động bình thường! Nhấn để cuộn đến câu mẫu.',
        true,
        0
    );
}

function requestNotificationPermission() {
    initNotificationManager().requestPermission().then(granted => {
        alert(granted 
            ? '✅ Đã cấp quyền thông báo!' 
            : '❌ Quyền bị từ chối. Tính năng sẽ không hoạt động.');
        updateNotificationStatus();
    });
}

function updateNotificationUI(running) {
    const startBtn = document.getElementById('startNotificationBtn');
    const stopBtn  = document.getElementById('stopNotificationBtn');
    const timeInput = document.getElementById('notificationTime');
    const krToggle  = document.getElementById('koreanFirstToggle');

    if (running) {
        startBtn.style.display = 'none';
        stopBtn.style.display = 'inline-block';
        if (timeInput) timeInput.disabled = true;
        if (krToggle) krToggle.disabled = true;
    } else {
        startBtn.style.display = 'inline-block';
        stopBtn.style.display = 'none';
        if (timeInput) timeInput.disabled = false;
        if (krToggle) krToggle.disabled = false;
    }
}

function updateNotificationStatus() {
    const div = document.getElementById('notificationStatus');
    if (!notificationManager) {
        div.innerHTML = 'Trạng thái: <span style="color:gray">Chưa khởi động</span>';
        return;
    }

    const s = notificationManager.getStatus();
    let html = '<b>Trạng thái:</b><br>';

    if (s.isRunning) {
        html += `<span style="color:green">▶️ Đang chạy</span><br>`;
        html += `Câu hiện tại: \( {s.currentPair}/ \){s.total}<br>`;
        html += `Hiển thị: ${s.langTurn}<br>`;
        html += `Khoảng: ${s.seconds}s`;
    } else {
        html += `<span style="color:orange">⏸️ Dừng</span><br>`;
    }

    html += `<br>Quyền: <code>${s.permission}</code>`;
    div.innerHTML = html;
}

window.scrollToSentence = function(index) {
    const pairs = document.querySelectorAll('.pair');
    if (pairs[index]) {
        pairs[index].scrollIntoView({ behavior: 'smooth', block: 'center' });
        pairs[index].classList.add('highlight');
        setTimeout(() => pairs[index].classList.remove('highlight'), 2500);
    }
};