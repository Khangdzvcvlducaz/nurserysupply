import { useCallback, useEffect, useRef, useState } from 'react';

export interface CameraDeviceItem {
  deviceId: string;
  label: string;
  isExternal: boolean;
}

interface CameraSignal {
  deviceId: string;
  label: string;
  width: number;
  height: number;
  frameRate?: number;
}

type CameraStatus = 'idle' | 'loading' | 'waiting' | 'ready' | 'error';

const FRAME_WAIT_MS = 10_000;

function classifyExternalCamera(label: string): boolean {
  const lower = label.toLowerCase();
  if (!lower) return false;
  if (lower.includes('facetime') || lower.includes('front') || lower.includes('back') || lower.includes('ultra wide')) {
    return false;
  }
  return (
    lower.includes('usb') ||
    lower.includes('hdmi') ||
    lower.includes('capture') ||
    lower.includes('cam link') ||
    lower.includes('elgato') ||
    lower.includes('sony') ||
    lower.includes('canon') ||
    lower.includes('fuji') ||
    lower.includes('nikon') ||
    lower.includes('external') ||
    lower.includes('uvc')
  );
}

async function enumerateCameras(media: MediaDevices): Promise<CameraDeviceItem[]> {
  try {
    const available = await media.enumerateDevices();
    return available.filter((device) => device.kind === 'videoinput' && device.deviceId)
      .map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || `Máy ảnh ${index + 1}`,
        isExternal: classifyExternalCamera(device.label),
      }));
  } catch {
    return [];
  }
}

function stopTracks(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

async function requestCamera(media: MediaDevices, deviceId: string, signal: AbortSignal) {
  const source: MediaTrackConstraints = deviceId
    ? { deviceId: { exact: deviceId } }
    : { facingMode: { ideal: 'user' } };

  try {
    return await media.getUserMedia({
      audio: false,
      video: { ...source, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
  } catch (error) {
    if (signal.aborted || !(error instanceof DOMException) || error.name !== 'OverconstrainedError') {
      throw error;
    }
    // Relax resolution preferences while retaining the exact device selection.
    return media.getUserMedia({ audio: false, video: deviceId ? { deviceId: { exact: deviceId } } : true });
  }
}

function waitForVideoFrame(video: HTMLVideoElement, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Camera request cancelled', 'AbortError'));
      return;
    }
    let frameCallback: number | undefined;
    let settled = false;
    const supportsFrameCallback = typeof video.requestVideoFrameCallback === 'function';

    function finish(error?: unknown) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      video.removeEventListener('loadeddata', checkFrame);
      video.removeEventListener('playing', checkFrame);
      if (frameCallback !== undefined) video.cancelVideoFrameCallback(frameCallback);
      if (error) reject(error);
      else resolve();
    }

    function checkFrame() {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth && video.videoHeight) {
        finish();
      } else if (supportsFrameCallback) {
        frameCallback = video.requestVideoFrameCallback(checkFrame);
      }
    }

    function abort() {
      finish(new DOMException('Camera request cancelled', 'AbortError'));
    }

    const timer = setTimeout(() => finish(new DOMException('No video frame', 'TimeoutError')), FRAME_WAIT_MS);
    signal.addEventListener('abort', abort, { once: true });
    if (supportsFrameCallback) {
      frameCallback = video.requestVideoFrameCallback(checkFrame);
    } else {
      video.addEventListener('loadeddata', checkFrame);
      video.addEventListener('playing', checkFrame);
    }
    void video.play().then(() => {
      if (!supportsFrameCallback) checkFrame();
    }).catch(finish);
  });
}

function cameraErrorMessage(error: unknown, selectedDevice: boolean): string {
  const name = error instanceof DOMException ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Trình duyệt chưa cấp quyền máy ảnh. Hãy cho phép Camera trong cài đặt của trang rồi bấm Thử lại.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return selectedDevice
        ? 'Máy ảnh đã chọn không còn khả dụng. Cắm lại thiết bị hoặc chọn nguồn khác trong Kiểm tra máy ảnh.'
        : 'Chưa tìm thấy máy ảnh. Cắm máy hoặc bộ thu USB rồi bấm Thử lại.';
    case 'NotReadableError':
    case 'AbortError':
      return 'Không mở được máy ảnh. Đóng ứng dụng đang dùng máy, kiểm tra cáp và nguồn điện, rồi thử lại.';
    case 'TimeoutError':
      return 'Đã mở thiết bị nhưng chưa nhận được hình. Kiểm tra nguồn máy ảnh và tín hiệu HDMI, rồi thử lại.';
    case 'NotSupportedError':
      return 'Trình duyệt chưa hỗ trợ chọn đúng máy ảnh. Hãy dùng Safari hoặc Chrome đã cập nhật.';
    default:
      return 'Chưa mở được hình từ máy ảnh. Kiểm tra kết nối rồi bấm Thử lại.';
  }
}

export function useCameraStream({ active, selectedCameraId }: { active: boolean; selectedCameraId: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const runRef = useRef<AbortController | null>(null);
  const [devices, setDevices] = useState<CameraDeviceItem[]>([]);
  const [cameraSignal, setCameraSignal] = useState<CameraSignal | null>(null);
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const stopCamera = useCallback(() => {
    runRef.current?.abort();
    runRef.current = null;
    const stream = streamRef.current;
    streamRef.current = null;
    stopTracks(stream);
    const video = videoRef.current;
    if (video && video.srcObject === stream) video.srcObject = null;
  }, []);

  const refreshDevices = useCallback(async () => {
    const media = navigator.mediaDevices;
    if (!media) return;
    const run = runRef.current;
    const available = await enumerateCameras(media);
    if (runRef.current === run) setDevices(available);
  }, []);

  const startCamera = useCallback(async () => {
    if (!active) return;
    stopCamera();
    setCameraSignal(null);
    setErrorMessage('');

    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) {
      setStatus('error');
      setErrorMessage(window.isSecureContext
        ? 'Trình duyệt này chưa cấp được quyền truy cập máy ảnh. Hãy mở trang bằng Safari hoặc Chrome.'
        : 'Hãy mở địa chỉ HTTPS của trang để dùng máy ảnh trên thiết bị này.');
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    runRef.current = controller;
    setStatus('loading');

    const connect = async (deviceId: string) => {
      const stream = await requestCamera(media, deviceId, signal);
      if (signal.aborted) {
        stopTracks(stream);
        throw new DOMException('Camera request cancelled', 'AbortError');
      }
      streamRef.current = stream;
      return stream;
    };

    const fail = (error: unknown) => {
      if (signal.aborted) return;
      stopCamera();
      setCameraSignal(null);
      setStatus('error');
      setErrorMessage(cameraErrorMessage(error, Boolean(selectedCameraId)));
      void refreshDevices();
    };

    try {
      if (selectedCameraId && media.getSupportedConstraints && !media.getSupportedConstraints().deviceId) {
        throw new DOMException('Exact device selection unavailable', 'NotSupportedError');
      }
      let stream = await connect(selectedCameraId);
      let available = await enumerateCameras(media);
      if (signal.aborted) return;

      // In automatic mode, prefer an external device the browser has named after granting permission.
      const external = !selectedCameraId ? available.find((device) => device.isExternal) : undefined;
      if (external && stream.getVideoTracks()[0]?.getSettings().deviceId !== external.deviceId) {
        stopTracks(stream);
        try {
          stream = await connect(external.deviceId);
        } catch (error) {
          if (signal.aborted) throw error;
          stream = await connect('');
        }
        available = await enumerateCameras(media);
        if (signal.aborted) return;
      }

      const track = stream.getVideoTracks()[0];
      const video = videoRef.current;
      if (!track || !video || track.readyState !== 'live') {
        throw new DOMException('No live video track', 'NotReadableError');
      }
      const reportedId = track.getSettings().deviceId;
      if (selectedCameraId && reportedId && reportedId !== selectedCameraId) {
        throw new DOMException('Selected device mismatch', 'NotFoundError');
      }
      setDevices(available);
      setStatus('waiting');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;

      let confirmed = false;
      let confirmation: Promise<void> | null = null;
      const setSignalInfo = () => {
        const current = track.getSettings();
        const device = available.find((camera) => camera.deviceId === current.deviceId);
        setCameraSignal({
          deviceId: current.deviceId ?? '',
          label: track.label || device?.label || 'Máy ảnh chưa có tên',
          width: video.videoWidth,
          height: video.videoHeight,
          frameRate: current.frameRate,
        });
      };
      const confirmFrame = () => {
        confirmation ??= waitForVideoFrame(video, signal).then(() => {
          if (signal.aborted || track.muted) return;
          confirmed = true;
          setSignalInfo();
          setStatus('ready');
        }).finally(() => { confirmation = null; });
        return confirmation;
      };

      track.addEventListener('ended', () => {
        if (signal.aborted) return;
        stopCamera();
        setCameraSignal(null);
        setStatus('error');
        setErrorMessage('Máy ảnh vừa ngắt kết nối. Cắm lại thiết bị rồi bấm Thử lại.');
        void refreshDevices();
      }, { signal });
      track.addEventListener('mute', () => setStatus('waiting'), { signal });
      track.addEventListener('unmute', () => {
        void confirmFrame().catch(fail);
      }, { signal });
      video.addEventListener('resize', () => {
        if (confirmed && !track.muted && video.videoWidth && video.videoHeight) setSignalInfo();
      }, { signal });
      await confirmFrame();
    } catch (error) {
      fail(error);
    }
  }, [active, refreshDevices, selectedCameraId, stopCamera]);

  useEffect(() => {
    if (!active) {
      setStatus('idle');
      setCameraSignal(null);
      return;
    }
    void startCamera();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
      stopCamera();
    };
  }, [active, startCamera, refreshDevices, stopCamera]);

  const captureFrame = useCallback((mirror: boolean): string | null => {
    const video = videoRef.current;
    const track = streamRef.current?.getVideoTracks()[0];
    if (!video || !track || track.muted || track.readyState !== 'live' || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return null;
    }

    // Keep the camera's framing and source pixels for the individual template crops.
    const captureScale = Math.min(1, 2560 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * captureScale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * captureScale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.imageSmoothingQuality = 'high';
    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const src = canvas.toDataURL('image/jpeg', 0.98);
    canvas.width = 0;
    canvas.height = 0;
    return src;
  }, []);

  return { videoRef, devices, cameraSignal, status, errorMessage, startCamera, refreshDevices, captureFrame };
}
