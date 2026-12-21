import { useCallback, useEffect, useRef, useState } from 'react';

export interface CameraDeviceItem {
  deviceId: string;
  label: string;
  isExternal: boolean;
}

interface UseCameraStreamOptions {
  active: boolean;
  selectedCameraId: string;
  onSelectCamera?: (deviceId: string) => void;
}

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

export function useCameraStream({
  active,
  selectedCameraId,
  onSelectCamera,
}: UseCameraStreamOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [devices, setDevices] = useState<CameraDeviceItem[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Máy ảnh ${idx + 1}`,
          isExternal: classifyExternalCamera(d.label || ''),
        }));
      setDevices(videoInputs);
      return videoInputs;
    } catch {
      return [];
    }
  }, []);

  const startCamera = useCallback(
    async (preferredDeviceId?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setErrorMessage('Mở trang qua HTTPS bằng Safari hoặc Chrome để dùng máy ảnh.');
        return;
      }

      setStatus('loading');
      setErrorMessage('');
      stopStream();

      const targetId = preferredDeviceId ?? selectedCameraId;

      const buildConstraints = (deviceId: string): MediaStreamConstraints => {
        if (deviceId) {
          return {
            audio: false,
            video: {
              deviceId: { exact: deviceId },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
          };
        }
        return {
          audio: false,
          video: {
            facingMode: { ideal: 'user' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        };
      };

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(buildConstraints(targetId));
        } catch {
          // If exact saved deviceId is unplugged, gracefully fall back to any available camera
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
          });
        }

        streamRef.current = stream;
        const activeTrack = stream.getVideoTracks()[0];
        const actualDeviceId = activeTrack?.getSettings()?.deviceId || '';
        setActiveDeviceId(actualDeviceId);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.playsInline = true;
          videoRef.current.muted = true;
          await videoRef.current.play().catch(() => {});
        }

        const enumerated = await refreshDevices();
        // If user had no preference yet and an external USB/capture camera is connected, note it
        if (!targetId && enumerated.length > 0 && actualDeviceId && onSelectCamera) {
          const ext = enumerated.find((d) => d.isExternal);
          if (ext && ext.deviceId !== actualDeviceId) {
            onSelectCamera(ext.deviceId);
          }
        }

        setStatus('ready');
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Trình duyệt chưa cho dùng máy ảnh. Hãy cấp quyền trong cài đặt hoặc chuyển sang tải ảnh.'
            : 'Chưa tìm thấy máy ảnh. Kiểm tra quyền truy cập, cắm lại máy ảnh USB hoặc chọn Tải ảnh.';
        setErrorMessage(msg);
        setStatus('error');
      }
    },
    [onSelectCamera, refreshDevices, selectedCameraId, stopStream]
  );

  useEffect(() => {
    if (!active) {
      stopStream();
      setStatus('idle');
      return;
    }

    startCamera(selectedCameraId);

    const handleDeviceChange = () => {
      refreshDevices();
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);

    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
      stopStream();
    };
  }, [active, selectedCameraId, startCamera, refreshDevices, stopStream]);

  const captureFrame = useCallback((mirror: boolean): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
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

  return {
    videoRef,
    devices,
    activeDeviceId,
    status,
    errorMessage,
    startCamera,
    refreshDevices,
    captureFrame,
  };
}
