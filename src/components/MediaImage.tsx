import type {MediaManifestImage} from '@/lib/media';

/* eslint-disable @next/next/no-img-element */
type MediaImageProps = {
  alt: string;
  loading?: 'lazy' | 'eager';
  priority?: boolean;
  illustrationLabel: string;
  isIllustration?: boolean;
} & ({
  image: MediaManifestImage;
  srcPrefix: string;
  sizes?: string;
  url?: never;
} | {
  url: string;
  width: number;
  height: number;
  image?: never;
  srcPrefix?: never;
  sizes?: never;
});

export function MediaImage(props: MediaImageProps) {
  const {alt, loading = 'lazy', priority = false, illustrationLabel, isIllustration = false} = props;
  if (!alt.trim()) throw new Error('MediaImage requires meaningful alt text.');
  const variants = props.image ? [...props.image.variants].sort((left, right) => left.width - right.width) : [];
  const largest = variants[variants.length - 1];
  if (!props.url && !largest) return null;

  return (
    <figure className={`media-image${isIllustration ? ' media-image--illustration' : ''}`}>
      <img
        src={props.url ?? `${props.srcPrefix}/${largest.file}`}
        srcSet={props.image ? variants.map((variant) => `${props.srcPrefix}/${variant.file} ${variant.width}w`).join(', ') : undefined}
        sizes={props.image ? props.sizes ?? props.image.sizes : undefined}
        width={props.url ? props.width : largest.width}
        height={props.url ? props.height : largest.height}
        alt={alt}
        loading={priority ? 'eager' : loading}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        style={props.image?.blurDataURL ? {backgroundImage: `url("${props.image.blurDataURL}")`} : undefined}
      />
      {isIllustration && <figcaption className="media-image__label">{illustrationLabel}</figcaption>}
    </figure>
  );
}
