"use client";

import type { ImageGeneration, ImageGenerationMetadata } from "@/db/schema";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  ArrowLeft02Icon,
  Cancel01Icon,
  Download04Icon,
  LinkSquare02Icon,
  PlayIcon,
  StopIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth/hooks";
import { env } from "@/lib/env";
import {
  getPreviewImageGeneration,
  updatePreviewImageGeneration,
} from "@/lib/preview/image-generation";
import { PREVIEW_MODE } from "@/lib/preview-mode";
import { buildCloudinaryUrl } from "@/lib/utils/cloudinary";

import {
  getImageGeneration,
  updateImageGeneration,
} from "../../app/(main)/image-generation/_actions";

interface ImageGenerationDetailPageProps {
  taskId: string;
}

type WorkflowStatus =
  | "not-started"
  | "pending"
  | "running"
  | "complete"
  | "error"
  | "cancelled";

interface StepState {
  step: number;
  status: WorkflowStatus;
  stepName: string;
  message: string;
}

interface GeneratedDescription {
  index: number;
  description: string;
}

interface GeneratedImage {
  descriptionIndex: number;
  imageIndex: number;
  url: string;
  publicId?: string;
}

const statusColors: Record<string, string> = {
  "not-started": "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  pending: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  running: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  complete: "bg-green-500/15 text-green-600 dark:text-green-400",
  error: "bg-red-500/15 text-red-600 dark:text-red-400",
  cancelled: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
};

export function ImageGenerationDetailPage({
  taskId,
}: ImageGenerationDetailPageProps) {
  const { user } = useAuth();
  const wsRef = useRef<WebSocket | null>(null);
  const backendUnavailableRef = useRef(false);

  const [task, setTask] = useState<ImageGeneration | null>(null);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [steps, setSteps] = useState<StepState[]>([]);
  const [descriptions, setDescriptions] = useState<GeneratedDescription[]>([]);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(
    null,
  );

  // Form state - defaults changed to 2 and 2
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [variationCount, setVariationCount] = useState(2);
  const [imagesPerDescription, setImagesPerDescription] = useState(2);
  const [isSaving, setIsSaving] = useState(false);

  const workflowId = taskId;

  // Load task data
  useEffect(() => {
    if (user && taskId) {
      loadTask();
    }
  }, [user, taskId]);

  const loadTask = async () => {
    if (!user) return;

    try {
      setIsPageLoading(true);
      const loadedTask = PREVIEW_MODE
        ? getPreviewImageGeneration(taskId, user.id)
        : await getImageGeneration(taskId, user.id, user.role === "admin");

      setTask(loadedTask);

      // Populate form
      setTitle(loadedTask.title);
      const metadata = loadedTask.metadata;
      if (metadata) {
        setDescription(metadata.description ?? "");
        setVariationCount(metadata.variationCount ?? 2);
        setImagesPerDescription(metadata.imagesPerDescription ?? 2);
      }

      if (loadedTask.data?.descriptions) {
        setDescriptions(loadedTask.data.descriptions);
      }
      if (loadedTask.data?.images) {
        setImages(loadedTask.data.images);
      }
    } catch (error) {
      console.error("Failed to load task:", error);
      toast.error("Failed to load image generation task");
    } finally {
      setIsPageLoading(false);
    }
  };

  // Connect to WebSocket
  const connect = useCallback(() => {
    const apiBaseUrl = env.NEXT_PUBLIC_API_CLIENT_URL;
    if (!apiBaseUrl) {
      setIsConnected(false);
      return;
    }

    const base = `${apiBaseUrl.replace("http", "ws")}/image-generation/workflow`;
    const wsUrl = env.NEXT_PUBLIC_API_AUTH_KEY
      ? `${base}?token=${env.NEXT_PUBLIC_API_AUTH_KEY}`
      : base;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setIsConnected(true);
      ws.send(JSON.stringify({ workflowId, command: "connect" }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);

      // Handle v1 envelope format
      if (data.v === 1) {
        switch (data.type) {
          case "step.update": {
            const { stepPath, status, message } = data.payload;
            const stepNum = Number.parseInt(stepPath, 10);

            setSteps((prev) => {
              const existing = prev.find((s) => s.step === stepNum);
              if (existing) {
                return prev.map((s) =>
                  s.step === stepNum ? { ...s, status, message } : s,
                );
              }
              return [
                ...prev,
                {
                  step: stepNum,
                  status,
                  stepName: getStepName(stepNum),
                  message,
                },
              ];
            });

            if (status === "complete" || status === "error") {
              if (stepNum === 3) {
                setIsRunning(false);
              }
            }

            if (stepNum >= 1 && status === "complete") {
              void fetchExistingData();
            }
            break;
          }

          case "descriptions.update": {
            const { descriptions: newDescriptions } = data.payload;
            setDescriptions(newDescriptions);
            break;
          }

          case "image.generated": {
            const { image } = data.payload;
            setImages((prev) => {
              const exists = prev.some(
                (img) =>
                  img.descriptionIndex === image.descriptionIndex &&
                  img.imageIndex === image.imageIndex,
              );
              return exists ? prev : [...prev, image];
            });
            break;
          }
        }
      }

      // Handle legacy format (workflow status)
      if (data.workflowId && data.steps) {
        setSteps(data.steps);
        if (data.status === "complete" || data.status === "error") {
          setIsRunning(false);
          if (PREVIEW_MODE && user && task) {
            const nextStatus =
              data.status === "complete" ? "complete" : "error";
            const updatedTask = updatePreviewImageGeneration(task.id, user.id, {
              status: nextStatus,
            });
            setTask(updatedTask);
          }
        }
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
    };

    ws.onerror = () => {
      backendUnavailableRef.current = true;
      setIsConnected(false);
    };

    wsRef.current = ws;
  }, [workflowId]);

  const fetchExistingData = async () => {
    if (backendUnavailableRef.current) {
      return;
    }

    const apiBaseUrl = env.NEXT_PUBLIC_API_CLIENT_URL;
    if (!apiBaseUrl) {
      return;
    }

    try {
      // Fetch descriptions from step 1
      const descResponse = await fetch(
        `${apiBaseUrl}/image-generation/data/${workflowId}/step/1`,
      );
      if (descResponse.ok) {
        const descData = await descResponse.json();
        if (descData?.descriptions) {
          setDescriptions(descData.descriptions);
          if (PREVIEW_MODE && user && task) {
            const existingData = (task.data ?? {}) as ImageGeneration["data"];
            const updatedTask = updatePreviewImageGeneration(task.id, user.id, {
              data: {
                ...existingData,
                descriptions: descData.descriptions,
              },
            });
            setTask(updatedTask);
          }
        }
      }

      // Fetch images from step 2
      const imgResponse = await fetch(
        `${apiBaseUrl}/image-generation/data/${workflowId}/step/2`,
      );
      if (imgResponse.ok) {
        const imgData = await imgResponse.json();
        if (imgData?.images) {
          setImages(imgData.images);
          if (PREVIEW_MODE && user && task) {
            const existingData = (task.data ?? {}) as ImageGeneration["data"];
            const updatedTask = updatePreviewImageGeneration(task.id, user.id, {
              data: {
                ...existingData,
                images: imgData.images,
              },
            });
            setTask(updatedTask);
          }
        }
      }
    } catch (error) {
      backendUnavailableRef.current = true;
      console.warn("Failed to fetch existing image generation data:", error);
    }
  };

  useEffect(() => {
    connect();
    // Also try to load existing data
    fetchExistingData();

    return () => {
      wsRef.current?.close();
    };
  }, [connect]);

  const getStepName = (step: number): string => {
    const names: Record<number, string> = {
      1: "Description Generator",
      2: "Image Generator",
      3: "Watermark Removal",
    };
    return names[step] ?? `Step ${step}`;
  };

  const handleSave = async () => {
    if (!user || !task || isSaving) return;

    try {
      setIsSaving(true);

      const metadata: ImageGenerationMetadata = {
        title,
        description,
        variationCount,
        imagesPerDescription,
      };

      const updatedTask = PREVIEW_MODE
        ? updatePreviewImageGeneration(task.id, user.id, {
            title,
            metadata,
          })
        : await updateImageGeneration(
            {
              id: task.id,
              title,
              metadata,
            },
            user.id,
          );

      setTask(updatedTask);
      if (PREVIEW_MODE) {
        await fetch(
          `${env.NEXT_PUBLIC_API_CLIENT_URL}/image-generation/metadata/${task.id}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...metadata,
              userId: user.id,
            }),
          },
        ).catch(() => undefined);
      }
      toast.success("Saved successfully");
    } catch (error) {
      console.error("Failed to save:", error);
      toast.error("Failed to save");
    } finally {
      setIsSaving(false);
    }
  };

  const handleStart = () => {
    if (!wsRef.current || !isConnected) {
      toast.error("Not connected to server");
      return;
    }

    const metadata: ImageGenerationMetadata = {
      title,
      description,
      variationCount,
      imagesPerDescription,
    };

    wsRef.current.send(
      JSON.stringify({
        workflowId,
        command: "start",
        params: { metadata },
      }),
    );

    setIsRunning(true);
    setSteps([]);
    setDescriptions([]);
    setImages([]);
    if (PREVIEW_MODE && user && task) {
      const updatedTask = updatePreviewImageGeneration(task.id, user.id, {
        title,
        metadata,
        status: "running",
        data: {
          descriptions: [],
          images: [],
        },
      });
      setTask(updatedTask);
    }
  };

  const handleStop = () => {
    if (!wsRef.current) return;

    wsRef.current.send(
      JSON.stringify({
        workflowId,
        command: "stop",
      }),
    );

    setIsRunning(false);
    if (PREVIEW_MODE && user && task) {
      const updatedTask = updatePreviewImageGeneration(task.id, user.id, {
        status: "error",
      });
      setTask(updatedTask);
    }
  };

  const handleDownload = async (
    url: string,
    publicId: string | undefined,
    descIndex: number,
    imgIndex: number,
  ) => {
    try {
      const downloadUrl = publicId
        ? buildCloudinaryUrl(publicId, { quality: 100, format: "png" })
        : url;
      const response = await fetch(downloadUrl);
      if (!response.ok) {
        throw new Error(`Download failed (${response.status})`);
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `image-${descIndex + 1}-${imgIndex + 1}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Failed to download image:", error);
      toast.error("Failed to download image");
    }
  };

  // Group images by description index
  const getImagesForDescription = (descIndex: number): GeneratedImage[] => {
    return images.filter((img) => img.descriptionIndex === descIndex);
  };

  const formDisabled = isPageLoading || isRunning || isSaving;

  if (isPageLoading || !task) {
    return (
      <div className="min-h-screen">
        <div className="mx-auto max-w-desktop py-6 sm:px-6 lg:px-8">
          <Card className="p-8">
            <div className="flex items-center justify-center">
              <Spinner className="w-8 h-8" />
              <span className="ml-2 text-muted-foreground">
                Loading image generation...
              </span>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-desktop py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Link href="/image-generation">
              <Button variant="ghost" size="icon">
                <HugeiconsIcon icon={ArrowLeft02Icon} className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-semibold">{task.title}</h1>
              <div className="flex items-center gap-2 mt-1">
                <Badge
                  className={statusColors[task.status] ?? statusColors.pending}
                >
                  {task.status}
                </Badge>
                <span
                  className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500" : "bg-red-500"}`}
                />
                <span className="text-sm text-muted-foreground">
                  {isConnected ? "Connected" : "Disconnected"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={formDisabled}>
              {isSaving ? <Spinner className="w-4 h-4 mr-2" /> : null}
              Save
            </Button>
            {isRunning ? (
              <Button variant="destructive" onClick={handleStop}>
                <HugeiconsIcon icon={StopIcon} className="w-4 h-4 mr-2" />
                Stop
              </Button>
            ) : (
              <Button onClick={handleStart} disabled={!isConnected}>
                <HugeiconsIcon icon={PlayIcon} className="w-4 h-4 mr-2" />
                Generate
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="title">Article Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={formDisabled}
                  placeholder="Enter article title"
                />
              </div>

              <div>
                <Label htmlFor="description">Article Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={formDisabled}
                  placeholder="Enter article description"
                  rows={4}
                />
              </div>

              <div>
                <Label htmlFor="variations">Number of Variations</Label>
                <Input
                  id="variations"
                  type="number"
                  min={1}
                  max={10}
                  value={variationCount}
                  onChange={(e) =>
                    setVariationCount(Number.parseInt(e.target.value, 10) || 1)
                  }
                  disabled={formDisabled}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  How many different prompts to generate (1-10)
                </p>
              </div>

              <div>
                <Label htmlFor="imagesPerDesc">Images per Description</Label>
                <Input
                  id="imagesPerDesc"
                  type="number"
                  min={1}
                  max={5}
                  value={imagesPerDescription}
                  onChange={(e) =>
                    setImagesPerDescription(
                      Number.parseInt(e.target.value, 10) || 1,
                    )
                  }
                  disabled={formDisabled}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  How many images per description (1-5)
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Results</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Steps Progress */}
              {steps.length > 0 && (
                <div className="mb-6 space-y-2">
                  {steps.map((step) => (
                    <div
                      key={step.step}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                    >
                      <div>
                        <span className="font-medium">{step.stepName}</span>
                        <p className="text-sm text-muted-foreground">
                          {step.message}
                        </p>
                      </div>
                      <Badge className={statusColors[step.status]}>
                        {step.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}

              {/* Descriptions with Images */}
              {descriptions.length > 0 ? (
                <div className="space-y-6">
                  {descriptions.map((desc) => {
                    const descImages = getImagesForDescription(desc.index);
                    return (
                      <div
                        key={desc.index}
                        className="border rounded-lg p-4 bg-muted/20"
                      >
                        {/* Description */}
                        <div className="mb-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="outline">
                              Variation {desc.index + 1}
                            </Badge>
                          </div>
                          <p className="text-sm text-foreground">
                            {desc.description}
                          </p>
                        </div>

                        {/* Images for this description */}
                        {descImages.length > 0 ? (
                          <div className="grid grid-cols-2 gap-3">
                            {descImages.map((img) => (
                              <div
                                key={`${img.descriptionIndex}-${img.imageIndex}`}
                                className="relative group"
                              >
                                <button
                                  type="button"
                                  className="w-full cursor-pointer"
                                  onClick={() => setSelectedImage(img)}
                                >
                                  {/* biome-ignore lint/performance/noImgElement: Cloudinary handles optimization */}
                                  <img
                                    src={
                                      img.publicId
                                        ? buildCloudinaryUrl(img.publicId, {
                                            width: 2000,
                                            quality: 100,
                                            format: "png",
                                          })
                                        : img.url
                                    }
                                    alt={`Variation ${desc.index + 1}, ${img.imageIndex + 1}`}
                                    className="w-full aspect-square object-cover rounded-lg"
                                  />
                                </button>
                                <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Button
                                    variant="secondary"
                                    size="icon"
                                    onClick={() => {
                                      const w = window.open(
                                        img.publicId
                                          ? buildCloudinaryUrl(img.publicId, {
                                              width: 2000,
                                              quality: 100,
                                              format: "png",
                                            })
                                          : img.url,
                                        "_blank",
                                        "noopener,noreferrer",
                                      );
                                      if (w) w.opener = null;
                                    }}
                                  >
                                    <HugeiconsIcon
                                      icon={LinkSquare02Icon}
                                      className="w-4 h-4"
                                    />
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    size="icon"
                                    onClick={() =>
                                      handleDownload(
                                        img.url,
                                        img.publicId,
                                        img.descriptionIndex,
                                        img.imageIndex,
                                      )
                                    }
                                  >
                                    <HugeiconsIcon
                                      icon={Download04Icon}
                                      className="w-4 h-4"
                                    />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : isRunning ? (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Spinner className="w-4 h-4" />
                            <span>Generating images...</span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : isRunning ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Spinner className="w-8 h-8 mb-4" />
                  <p className="text-muted-foreground">
                    Generating descriptions...
                  </p>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <p>No images generated yet.</p>
                  <p className="text-sm mt-1">
                    Fill in the form and click "Generate" to start.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Image Lightbox */}
      <DialogPrimitive.Root
        open={selectedImage !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedImage(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/80" />
          <DialogPrimitive.Popup className="fixed inset-0 z-50 flex items-center justify-center outline-none">
            {selectedImage && (
              <div className="relative">
                <div className="absolute -top-12 right-0 z-10 flex gap-2">
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    onClick={() => {
                      const w = window.open(
                        selectedImage.publicId
                          ? buildCloudinaryUrl(selectedImage.publicId, {
                              width: 2000,
                              quality: 100,
                              format: "png",
                            })
                          : selectedImage.url,
                        "_blank",
                        "noopener,noreferrer",
                      );
                      if (w) w.opener = null;
                    }}
                  >
                    <HugeiconsIcon
                      icon={LinkSquare02Icon}
                      className="w-4 h-4"
                    />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    onClick={() =>
                      handleDownload(
                        selectedImage.url,
                        selectedImage.publicId,
                        selectedImage.descriptionIndex,
                        selectedImage.imageIndex,
                      )
                    }
                  >
                    <HugeiconsIcon icon={Download04Icon} className="w-4 h-4" />
                  </Button>
                  <DialogPrimitive.Close
                    render={<Button variant="secondary" size="icon-sm" />}
                  >
                    <HugeiconsIcon
                      icon={Cancel01Icon}
                      className="w-4 h-4"
                      strokeWidth={2}
                    />
                  </DialogPrimitive.Close>
                </div>
                {/* biome-ignore lint/performance/noImgElement: Cloudinary handles optimization */}
                <img
                  src={
                    selectedImage.publicId
                      ? buildCloudinaryUrl(selectedImage.publicId, {
                          width: 2000,
                          quality: 100,
                          format: "png",
                        })
                      : selectedImage.url
                  }
                  alt={`Variation ${selectedImage.descriptionIndex + 1}, ${selectedImage.imageIndex + 1}`}
                  className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg"
                />
              </div>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
