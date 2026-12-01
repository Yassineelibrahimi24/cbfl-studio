import { MOODS, type MoodId } from '../theory/compose';

export function Beginner({
  mood,
  setMood,
  ready,
  playing,
  recording,
  voiceError,
  onMake,
  onVoice,
  onDownload,
  onAdvanced,
}: {
  mood: MoodId;
  setMood: (mood: MoodId) => void;
  ready: boolean;
  playing: boolean;
  recording: boolean;
  voiceError: string;
  onMake: () => void;
  onVoice: () => void;
  onDownload: () => void;
  onAdvanced: () => void;
}) {
  return (
    <section className="beginner">
      <div className="beginner-card">
        <h1>Make a beat</h1>
        <p className="lead">Pick a feeling. One tap writes the song and plays it.</p>
        <div className="moods" role="group" aria-label="Feeling">
          {MOODS.map((item) => (
            <button key={item.id} type="button" className={mood === item.id ? 'mood on' : 'mood'} onClick={() => setMood(item.id)} aria-pressed={mood === item.id}>
              <strong>{item.label}</strong>
              <span>{item.blurb}</span>
            </button>
          ))}
        </div>
        {ready ? (
          <>
            <p className="now" aria-live="polite">
              {recording ? 'Recording. Press Stop when you are done.' : playing ? 'Your beat is playing.' : 'Your beat is ready.'}
            </p>
            {voiceError ? <p className="voice-error">{voiceError}</p> : null}
            <div className="actions">
              <button className="btn play big" type="button" onClick={onMake}>Another beat</button>
              <button className={recording ? 'btn stop big' : 'btn big'} type="button" onClick={onVoice}>{recording ? 'Stop' : 'Add my voice'}</button>
              <button className="btn big" type="button" onClick={onDownload}>Download MP3</button>
            </div>
          </>
        ) : (
          <button className="btn play big" type="button" onClick={onMake}>Make a beat</button>
        )}
        <details className="studio-fold" onToggle={(event) => { if (event.currentTarget.open) onAdvanced(); }}>
          <summary>Full studio</summary>
        </details>
      </div>
    </section>
  );
}
