import type {
  GeneratedDescription,
  GeneratedImage,
  ImageGeneration,
  ImageGenerationData,
  ImageGenerationMetadata,
} from "@/db/schema";

const STORAGE_KEY = "seo_preview_image_generations";

function readTasks(): ImageGeneration[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];

  try {
    const data = JSON.parse(raw) as ImageGeneration[];
    return data.map((task) => ({
      ...task,
      createdAt: new Date(task.createdAt),
      updatedAt: new Date(task.updatedAt),
    }));
  } catch {
    return [];
  }
}

function writeTasks(tasks: ImageGeneration[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function withTasks(mutator: (tasks: ImageGeneration[]) => ImageGeneration[]) {
  const tasks = readTasks();
  const next = mutator(tasks);
  writeTasks(next);
  return next;
}

function generateId() {
  return `preview-image-${crypto.randomUUID()}`;
}

export function listPreviewImageGenerations(userId: string): ImageGeneration[] {
  return readTasks()
    .filter((task) => task.userId === userId && !task.archived)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export function createPreviewImageGeneration(
  userId: string,
  payload: { title: string; metadata?: ImageGenerationMetadata },
): ImageGeneration {
  const metadata: ImageGenerationMetadata = payload.metadata ?? {
    title: payload.title,
    description: "",
    variationCount: 2,
    imagesPerDescription: 2,
  };

  const task: ImageGeneration = {
    id: generateId(),
    title: payload.title,
    metadata,
    data: null,
    status: "not-started",
    archived: false,
    userId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  withTasks((tasks) => [task, ...tasks]);
  return task;
}

export function getPreviewImageGeneration(
  id: string,
  userId: string,
): ImageGeneration {
  const task = readTasks().find((item) => item.id === id && item.userId === userId);
  if (!task) {
    throw new Error("Image generation task not found");
  }
  return task;
}

export function updatePreviewImageGeneration(
  id: string,
  userId: string,
  patch: {
    title?: string;
    metadata?: ImageGenerationMetadata;
    status?: ImageGeneration["status"];
    data?: ImageGenerationData | null;
  },
): ImageGeneration {
  let updated: ImageGeneration | null = null;

  withTasks((tasks) =>
    tasks.map((task) => {
      if (task.id !== id || task.userId !== userId) return task;
      updated = {
        ...task,
        title: patch.title ?? task.title,
        metadata: patch.metadata ?? task.metadata,
        status: patch.status ?? task.status,
        data: patch.data ?? task.data,
        updatedAt: new Date(),
      };
      return updated;
    }),
  );

  if (!updated) {
    throw new Error("Image generation task not found");
  }

  return updated;
}

export function archivePreviewImageGeneration(id: string, userId: string) {
  withTasks((tasks) =>
    tasks.map((task) =>
      task.id === id && task.userId === userId
        ? { ...task, archived: true, updatedAt: new Date() }
        : task,
    ),
  );
}

export function buildPreviewGeneratedDescriptions(
  title: string,
  baseDescription: string,
  variationCount: number,
): GeneratedDescription[] {
  const base = baseDescription.trim() || `Editorial illustration for ${title}`;
  return Array.from({ length: Math.max(1, variationCount) }, (_, index) => ({
    index,
    description: `${base}. Variation ${index + 1} with a clean editorial composition and no text overlays.`,
  }));
}

export function buildPreviewGeneratedImages(
  taskId: string,
  descriptions: GeneratedDescription[],
  imagesPerDescription: number,
): GeneratedImage[] {
  const count = Math.max(1, imagesPerDescription);
  const baseSeed = taskId.replace(/[^a-zA-Z0-9]/g, "");
  const images: GeneratedImage[] = [];

  for (const description of descriptions) {
    for (let imageIndex = 0; imageIndex < count; imageIndex += 1) {
      const seed = `${baseSeed}-${description.index}-${imageIndex}`;
      images.push({
        descriptionIndex: description.index,
        imageIndex,
        url: `https://picsum.photos/seed/${seed}/1280/720`,
        publicId: "",
      });
    }
  }

  return images;
}
