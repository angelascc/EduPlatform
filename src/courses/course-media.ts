import { publicMediaUrl, storedMediaFilename } from '../common/media-url';

type MediaKind = 'image' | 'video';

function mediaPath(id: number, kind: MediaKind, name: string) {
  return `/api/courses/${id}/media/${kind}/${name}`;
}

export function courseMediaUrl(id: number, kind: MediaKind, name: string) {
  return publicMediaUrl(mediaPath(id, kind, name));
}

export function courseImageFilename(id: number, reference: string | null) {
  return courseMediaFilename(id, 'image', reference);
}

export function courseMediaFilename(
  id: number,
  kind: MediaKind,
  reference: string | null,
) {
  const filename = storedMediaFilename(reference, (name) =>
    mediaPath(id, kind, name),
  );
  const extension =
    kind === 'image' ? /\.(jpg|png|webp|gif)$/ : /\.(mp4|webm)$/;
  return filename && extension.test(filename) ? filename : null;
}

export function withCourseImageUrl<
  T extends { id: number; imageUrl: string | null },
>(course: T): T {
  const filename = courseImageFilename(course.id, course.imageUrl);
  return filename
    ? { ...course, imageUrl: courseMediaUrl(course.id, 'image', filename) }
    : course;
}

export function withCourseMediaUrls<
  T extends { id: number; imageUrl: string | null; videoUrl: string | null },
>(course: T): T {
  const filename = courseMediaFilename(course.id, 'video', course.videoUrl);
  const withImage = withCourseImageUrl(course);
  return filename
    ? { ...withImage, videoUrl: courseMediaUrl(course.id, 'video', filename) }
    : withImage;
}
