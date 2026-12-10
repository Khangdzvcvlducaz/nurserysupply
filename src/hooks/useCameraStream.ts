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
          label: d.label || `Camera ${idx + 1}`,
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
        setErrorMessage('Camera access requires HTTPS or a supported Safari / Chrome browser.');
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
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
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
            ? 'Camera permission was blocked. Allow camera access in Safari settings or import 4 photos below.'
            : 'No camera detected. Connect your external USB camera to the iPad, check permission, or import 4 photos.';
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
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      return null;
    }

    const outW = 1024;
    const outH = 624; // Exact 512:312 slot aspect ratio at 2x resolution
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const targetRatio = outW / outH;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const videoRatio = vw / vh;

    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (videoRatio > targetRatio) {
      sw = vh * targetRatio;
      sx = (vw - sw) / 2;
    } else {
      sh = vw / targetRatio;
      sy = (vh - sh) / 2;
    }

    ctx.save();
    if (mirror) {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, outW, outH);
    ctx.restore();

    return canvas.toDataURL('image/jpeg', 0.94);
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
