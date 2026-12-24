// V1.8.3: a picture in the preview. Nothing is read until "Show picture"; another file (a new key) unloads it.
import { useEffect, useRef, useState } from 'react';
import { MAX_PICTURE_BYTES, PICTURE_TYPES } from '../../main/core/picture-limits';
import { Icon } from '../design/icons';

interface Props {
  projectId: string;
  rel: string;
  name: string;
  ext: string;
  size: string;
  bytes: number;
  hidden: boolean; // sensitive: by name, or blurred by hand
}

export function PicturePreview({ projectId, rel, name, ext, size, bytes, hidden }: Props) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [big, setBig] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (big) dialog.current?.showModal();
  }, [big]);

  const show = async (): Promise<void> => {
    setBusy(true);
    try {
      const r = await window.hive.readPicture(projectId, rel);
      setUrl(r.url ?? '');
      setError(r.error ?? '');
    } catch {
      setError('This picture could not be read.');
    }
    setBusy(false);
  };
  const broken = (): void => {
    setUrl('');
    setBig(false);
    setError('This picture could not be read.');
  };
  const large = bytes > MAX_PICTURE_BYTES;

  return (
    <div className="preview-body preview-binary muted preview-picture">
      {url && !hidden ? (
        <>
          <button type="button" className="picture-fit" aria-label={`Show ${name} larger`} onClick={() => setBig(true)}>
            <img src={url} alt={name} onError={broken} />
          </button>
          {big && (
            <dialog ref={dialog} className="confirm picture-large" aria-label={name} onCancel={() => setBig(false)} onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}>
              <img src={url} alt={name} />
              <div className="confirm-row">
                <button type="button" className="chip" onClick={() => setBig(false)}>Close</button>
              </div>
            </dialog>
          )}
        </>
      ) : (
        <>
          <Icon name="file" size={32} />
          <p>{name}<br />{(PICTURE_TYPES[ext] ?? 'picture').replace(/^image\/|\+xml$|^x-/g, '').toUpperCase()} picture · {size}</p>
          {hidden ? (
            <p>Hidden: this file is marked as sensitive.</p>
          ) : large ? (
            <p>This picture is too large to show here.</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : (
            <button type="button" className="chip is-active" disabled={busy} onClick={() => void show()}>Show picture</button>
          )}
        </>
      )}
    </div>
  );
}
