import { MOODS, type MoodId } from '../theory/compose';

export function Beginner({
  mood,
  setMood,
  ready,
  playing,
  recording,
  voiceError,
  onMake,
  onRhythm,
  onLow,
  onTune,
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
  onRhythm: () => void;
  onLow: () => void;
  onTune: () => void;
  onVoice: () => void;
  onDownload: () => void;
  onAdvanced: () => void;
}) {
  return (
    <section className="beginner">
      <div className="beginner-card">
        <h1>Make a beat</h1>
        <p className="lead">{ready ? 'Keep this song, or change one part of it.' : 'Pick a feeling. One tap writes the song and plays it.'}</p>
        <div className="moods" role="group" aria-label="Feeling">
          {MOODS.map((item) => (
            <button key={item.id} type="button" className={mood === item.id ? 'mood on' : 'mood'} title={item.blurb} onClick={() => setMood(item.id)} aria-pressed={mood === item.id}>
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
              <button className="shape play" type="button" title="Write a whole new song in this feeling." onClick={onMake}>
                <strong>Another beat</strong>
                <span>A whole new song in this feeling</span>
              </button>
              <button className="shape" type="button" title="The part you nod to." onClick={onRhythm}>
                <strong>Change the rhythm</strong>
                <span>The part you nod to</span>
              </button>
              <button className="shape" type="button" title="The bass under the kick." onClick={onLow}>
                <strong>Change the low notes</strong>
                <span>The bass under the kick</span>
              </button>
              <button className="shape" type="button" title="The part you could hum." onClick={onTune}>
                <strong>Change the tune</strong>
                <span>The part you could hum</span>
              </button>
              <button className={recording ? 'shape stop' : 'shape'} type="button" title="Sing or talk on top of the beat." onClick={onVoice}>
                <strong>{recording ? 'Stop' : 'Add my voice'}</strong>
                <span>Sing or talk on top</span>
              </button>
              <button className="shape" type="button" title="Save this song on your computer." onClick={onDownload}>
                <strong>Download MP3</strong>
                <span>Save this song on your computer</span>
              </button>
            </div>
          </>
        ) : (
          <button className="btn play big" type="button" title="Write the whole song and play it." onClick={onMake}>Make a beat</button>
        )}
        <details className="studio-fold" onToggle={(event) => { if (event.currentTarget.open) onAdvanced(); }}>
          <summary title="Open the grids, mixer, sounds, and record.">Make it yours</summary>
        </details>
      </div>
    </section>
  );
}
