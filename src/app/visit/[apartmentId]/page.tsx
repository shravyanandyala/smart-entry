"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Spinner } from "@/components/Spinner";
import Image from "next/image";

type Step = "form" | "camera" | "preview" | "submitting";

export default function VisitPage({
  params,
}: {
  params: Promise<{ apartmentId: string }>;
}) {
  const { apartmentId } = use(params);
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [step, setStep] = useState<Step>("form");
  const [visitorName, setVisitorName] = useState("");
  const [visitorMessage, setVisitorMessage] = useState("");
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (step === "camera" && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [step]);

  const startCamera = async (facing: "user" | "environment" = facingMode) => {
    setCameraError(null);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setStep("camera");
    } catch {
      setCameraError("Camera access was denied. Please allow camera access to continue.");
    }
  };

  const flipCamera = () => {
    const newFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(newFacing);
    startCamera(newFacing);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.srcObject) return;
    if (!video.videoWidth || !video.videoHeight) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Could not capture photo. Please try again.");
      return;
    }
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.8);

    const stream = video.srcObject as MediaStream;
    stream.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    setPhotoBase64(dataUrl);
    setStep("preview");
  };

  const retakePhoto = () => {
    setPhotoBase64(null);
    startCamera();
  };

  const submitVisit = async (photo: string | null) => {
    setStep("submitting");

    try {
      const res = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apartmentId,
          visitorName,
          visitorMessage,
          photoBase64: photo ?? "",
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to submit");
      }

      const { visit, statusToken, notified, contactHints } = await res.json();
      const qs = new URLSearchParams();
      if (statusToken) qs.set("token", statusToken);
      qs.set("notified", String(!!notified));
      if (contactHints?.length) qs.set("contacts", contactHints.join(","));
      router.push(`/visit/${apartmentId}/waiting/${visit.id}?${qs.toString()}`);
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : "Something went wrong");
      setStep(photo ? "preview" : "form");
    }
  };

  const confirmAndSubmit = async () => {
    if (!photoBase64) return;
    await submitVisit(photoBase64);
  };

  /*
  To allow visitors to submit without a photo, uncomment this function and add a button to the form.
  const skipPhotoAndSubmit = async () => {
    await submitVisit(null);
  };
  */

  const steps: Step[] = ["form", "camera", "preview", "submitting"];
  const currentStepIndex = steps.indexOf(step);

  return (
    <div className="min-h-screen bg-[#09090b]">
      <header className="border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto max-w-md px-6 py-4">
          <h1 className="text-lg font-semibold text-white">
            Ring the doorbell
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 py-8">
        <div className="mb-8 flex items-center justify-center gap-2">
          {["form", "camera", "preview"].map((s, i) => (
            <div
              key={s}
              className={`h-1 flex-1 max-w-16 rounded-full transition-colors duration-200 ${
                i < currentStepIndex
                  ? "bg-zinc-400"
                  : i === currentStepIndex
                    ? "bg-white"
                    : "bg-zinc-800"
              }`}
            />
          ))}
        </div>

        {step === "form" && (
          <div className="space-y-5">
            <div>
              <label
                htmlFor="name"
                className="mb-1.5 block text-sm font-medium text-zinc-400"
              >
                Your name
              </label>
              <input
                id="name"
                type="text"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-600 transition-colors focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
            <div>
              <label
                htmlFor="message"
                className="mb-1.5 block text-sm font-medium text-zinc-400"
              >
                Purpose <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              <input
                id="message"
                type="text"
                value={visitorMessage}
                onChange={(e) => setVisitorMessage(e.target.value)}
                placeholder="e.g. Delivery, package pickup"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-600 transition-colors focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
              />
            </div>
            <button
              onClick={() => startCamera()}
              disabled={!visitorName.trim()}
              className="w-full rounded-lg bg-white py-3.5 font-semibold text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-600"
            >
              Take a photo & ring
            </button>
          </div>
        )}

        {step === "camera" && (
          <div className="space-y-6">
            {cameraError && (
              <ErrorMessage>{cameraError}</ErrorMessage>
            )}
            <div className="overflow-hidden rounded-xl border border-zinc-800 bg-black">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`aspect-[3/4] h-full w-full object-cover ${facingMode === "user" ? "-scale-x-100" : ""}`}
              />
              <canvas ref={canvasRef} className="hidden" />
            </div>
            <div className="flex items-center justify-center gap-6">
              <button
                onClick={flipCamera}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-600 bg-zinc-800 text-zinc-300 transition-colors hover:bg-zinc-700"
                aria-label="Flip camera"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" />
                  <path d="M13 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5" />
                  <polyline points="15 3 13 5 15 7" />
                  <polyline points="9 21 11 19 9 17" />
                </svg>
              </button>
              <button
                onClick={capturePhoto}
                className="flex h-18 w-18 items-center justify-center rounded-full border-4 border-zinc-600 bg-white transition-all duration-150 [animation:capture-pulse_2s_ease-in-out_infinite] active:scale-95"
                aria-label="Capture photo"
              >
                <span className="h-12 w-12 rounded-full bg-white" />
              </button>
              <div className="w-10" />
            </div>
          </div>
        )}

        {step === "preview" && photoBase64 && (
          <div className="space-y-5">
            {cameraError && (
              <ErrorMessage>{cameraError}</ErrorMessage>
            )}
            <div className="overflow-hidden rounded-xl border border-zinc-800">
              <Image
                src={photoBase64}
                alt="Your photo"
                className="aspect-[3/4] w-full object-cover"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={retakePhoto}
                className="flex-1 rounded-lg border border-zinc-700 py-3 font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
              >
                Retake
              </button>
              <button
                onClick={confirmAndSubmit}
                className="flex-1 rounded-lg bg-white py-3 font-semibold text-black transition-colors hover:bg-zinc-200"
              >
                Confirm & ring
              </button>
            </div>
          </div>
        )}

        {step === "submitting" && (
          <div className="flex flex-col items-center gap-6 py-16">
            <Spinner size="lg" />
            <p className="text-zinc-400">Sending your visit request...</p>
          </div>
        )}
      </main>
    </div>
  );
}
