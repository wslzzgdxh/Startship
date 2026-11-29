// AVC level 5.1 covers 3840 × 2160 at 30 fps. Let the browser choose its
// available MP4 encoder when it does not advertise that AVC profile.
const mp4Formats = ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=vp9', 'video/mp4'];
const framesPerSecond = 30;

export function createViewportRecorder(button, status, renderFrame) {
  let source, mimeType, session;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function finish(recording, message) {
    clearInterval(recording.heartbeat);
    recording.stream.getTracks().forEach((track) => track.stop());
    session = undefined;
    button.disabled = false;
    button.textContent = '开始录制';
    delete button.dataset.recording;
    showStatus(message);
  }

  button.onclick = () => {
    if (session) {
      button.disabled = true;
      button.textContent = '正在生成…';
      session.recorder.stop();
      return;
    }

    const canvas = document.createElement('canvas');
    let stream;
    try {
      canvas.width = source.width;
      canvas.height = source.height;
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Could not create recording canvas');
      stream = canvas.captureStream(framesPerSecond);
      // Allocate more bits for moving latticework, terrain and exhaust.
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 48_000_000 });
      const recording = { canvas, context, stream, recorder };
      const chunks = [];
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      recorder.onerror = () => {
        if (session === recording) finish(recording, '录制失败，请重试。');
      };
      recorder.onstop = () => {
        if (session !== recording) return;
        if (!chunks.length) {
          finish(recording, '没有捕获到画面，请重新录制。');
          return;
        }
        const type = recorder.mimeType || chunks[0].type;
        const url = URL.createObjectURL(new Blob(chunks, { type }));
        const link = document.createElement('a');
        link.href = url;
        const timestamp = new Date().toISOString().replaceAll(':', '-');
        link.download = `starship-${timestamp}.mp4`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
        finish(recording, '录制完成，已发起 MP4 下载。');
      };
      recorder.start();
      session = recording;
      renderFrame();
      // Keep the last frame in the video while playback is paused or another tab is open.
      recording.heartbeat = setInterval(() => context.drawImage(canvas, 0, 0), 100);
      button.textContent = '结束录制';
      button.dataset.recording = '';
      showStatus(`正在录制 MP4 · ${canvas.width} × ${canvas.height}`);
    } catch {
      if (session) finish(session, '录制启动失败，请重试。');
      else {
        stream?.getTracks().forEach((track) => track.stop());
        showStatus('录制启动失败，请重试。');
      }
    }
  };

  return {
    connect(canvas) {
      source = canvas;
      mimeType = typeof canvas.captureStream === 'function' &&
        mp4Formats.find((type) => window.MediaRecorder?.isTypeSupported(type));
      button.disabled = !mimeType;
      if (!mimeType) showStatus('当前浏览器不支持直接录制 MP4。');
    },
    capture(canvas) {
      if (!session || session.recorder.state !== 'recording') return;
      session.context.drawImage(canvas, 0, 0);
    },
  };
}
