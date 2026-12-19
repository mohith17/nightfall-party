import { useState } from 'react';
import { Check, Crosshair, RotateCw, Shuffle } from 'lucide-react';
import { DuoMatchView, RadarBoardView, RadarShip, RadarStrikeView } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { PillButton } from '../../ui/primitives/PillButton';

interface RadarStrikeBoardProps {
  match: DuoMatchView;
  myId: string;
}

const SHIP_COLORS: Record<RadarShip['id'], string> = {
  carrier: '#38bdf8',
  cruiser: '#a855f7',
  sub: '#34d399',
};

function SonarGrid({
  gridSize,
  board,
  title,
  interactive,
  selectedShipId,
  onTapCell,
}: {
  gridSize: number;
  board: RadarBoardView;
  title: string;
  interactive: boolean;
  selectedShipId?: RadarShip['id'] | null;
  onTapCell?: (cell: number) => void;
}) {
  const shotMap = new Map(board.shotsReceived.map((s) => [s.cell, s.hit]));
  const shipCellMap = new Map<number, RadarShip>();
  for (const s of board.allShips ?? board.sunkShips) {
    for (const c of s.cells) shipCellMap.set(c, s);
  }

  return (
    <div style={{ display: 'grid', gap: 6, justifyItems: 'center', width: '100%' }}>
      <div style={{ fontSize: '0.72rem', fontWeight: 900, color: 'var(--text-muted)' }}>
        {title} · {board.shipsRemaining} ship{board.shipsRemaining === 1 ? '' : 's'} afloat
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gap: 4,
          width: '100%',
          maxWidth: 295,
        }}
      >
        {Array.from({ length: gridSize * gridSize }, (_, cell) => {
          const shot = shotMap.get(cell);
          const ship = shipCellMap.get(cell);
          const isSelected = Boolean(selectedShipId && ship?.id === selectedShipId);
          const alreadyShot = shot !== undefined;
          const canTap = interactive && !alreadyShot;

          let bg = 'var(--bg-pill)';
          let border = 'var(--border-subtle)';
          let icon = '';

          if (shot === true) {
            bg = ship?.sunk ? 'rgba(225, 29, 72, 0.36)' : 'rgba(245, 158, 11, 0.28)';
            border = ship?.sunk ? '#fb7185' : '#f59e0b';
            icon = ship?.sunk ? '☠️' : '💥';
          } else if (shot === false) {
            bg = 'rgba(148, 163, 184, 0.14)';
            icon = '·';
          } else if (ship) {
            bg = `${SHIP_COLORS[ship.id]}33`;
            border = isSelected ? '#ffffff' : SHIP_COLORS[ship.id];
          }

          return (
            <button
              key={cell}
              type="button"
              disabled={!canTap}
              onClick={() => onTapCell?.(cell)}
              style={{
                aspectRatio: '1 / 1',
                borderRadius: 8,
                border: `1.5px solid ${border}`,
                background: bg,
                color: shot === false ? 'var(--text-muted)' : '#fff',
                fontSize: shot === false ? '1.1rem' : '0.82rem',
                fontWeight: 900,
                cursor: canTap ? 'pointer' : 'default',
                display: 'grid',
                placeItems: 'center',
                padding: 0,
              }}
            >
              {icon}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function RadarStrikeBoard({ match, myId }: RadarStrikeBoardProps) {
  const view = match.view as RadarStrikeView;
  const myIdx = match.players.findIndex((p) => p.id === myId);
  const amPlayer = myIdx !== -1;
  const enemyIdx: 0 | 1 = myIdx === 0 ? 1 : 0;

  const [selectedShip, setSelectedShip] = useState<RadarShip['id']>('carrier');
  const [horizontal, setHorizontal] = useState(true);
  const [mobileView, setMobileView] = useState<'ENEMY' | 'MINE'>('ENEMY');

  const isMyTurn = match.status === 'PLAYING' && view.phase === 'BATTLE' && view.turnIndex === myIdx;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {/* Live Status Banner */}
      <div
        style={{
          padding: '9px 12px',
          borderRadius: 13,
          background: match.status === 'FINISHED' ? 'rgba(34, 197, 94, 0.16)' : 'var(--accent-soft)',
          border: `1px solid ${match.status === 'FINISHED' ? '#22c55e' : 'var(--accent)'}`,
          textAlign: 'center',
          fontSize: '0.8rem',
          fontWeight: 800,
        }}
      >
        {match.status === 'FINISHED' ? match.headline : view.lastEvent}
      </div>

      {/* SETUP PHASE */}
      {view.phase === 'SETUP' ? (
        amPlayer ? (
          <div style={{ display: 'grid', gap: 10, justifyItems: 'center' }}>
            {!view.ready[myIdx] && (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {(view.boards[myIdx].allShips ?? []).map((s) => (
                    <PillButton
                      key={s.id}
                      active={selectedShip === s.id}
                      onClick={() => setSelectedShip(s.id)}
                      style={{ padding: '4px 10px', fontSize: '0.72rem', borderColor: SHIP_COLORS[s.id] }}
                    >
                      {s.name} ({s.size})
                    </PillButton>
                  ))}
                  <PillButton
                    onClick={() => setHorizontal((h) => !h)}
                    style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                  >
                    <RotateCw size={12} /> {horizontal ? 'Horiz →' : 'Vert ↓'}
                  </PillButton>
                  <PillButton
                    onClick={() => socket.emit('duo:action', { type: 'RANDOMIZE' })}
                    style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                  >
                    <Shuffle size={12} /> Shuffle
                  </PillButton>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  Tap any square to place your selected ship, or hit Ready right away!
                </div>
              </>
            )}

            <SonarGrid
              gridSize={view.gridSize}
              board={view.boards[myIdx]}
              title="YOUR FLEET"
              interactive={!view.ready[myIdx]}
              selectedShipId={selectedShip}
              onTapCell={(cell) =>
                socket.emit('duo:action', {
                  type: 'PLACE_SHIP',
                  shipId: selectedShip,
                  cell,
                  horizontal,
                })
              }
            />

            {view.ready[myIdx] ? (
              <span className="bloomm-pill" style={{ color: '#22c55e', borderColor: '#22c55e' }}>
                <Check size={14} /> Fleet Locked — waiting for {match.players[enemyIdx].name}...
              </span>
            ) : (
              <PillButton
                variant="primary"
                onClick={() => socket.emit('duo:action', { type: 'READY_FLEET' })}
              >
                <Check size={15} /> Lock Fleet & Launch Radar
              </PillButton>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 18, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            🚢 Both captains are secretly deploying their fleets (spoiler-free!).
          </div>
        )
      ) : (
        /* BATTLE & FINISHED PHASE */
        <div style={{ display: 'grid', gap: 10 }}>
          {amPlayer && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
              <PillButton
                active={mobileView === 'ENEMY'}
                onClick={() => setMobileView('ENEMY')}
                style={{ padding: '5px 12px', fontSize: '0.74rem' }}
              >
                <Crosshair size={13} /> Fire at {match.players[enemyIdx].name}
              </PillButton>
              <PillButton
                active={mobileView === 'MINE'}
                onClick={() => setMobileView('MINE')}
                style={{ padding: '5px 12px', fontSize: '0.74rem' }}
              >
                🛡️ My Fleet
              </PillButton>
            </div>
          )}

          {amPlayer ? (
            mobileView === 'ENEMY' ? (
              <SonarGrid
                gridSize={view.gridSize}
                board={view.boards[enemyIdx]}
                title={
                  isMyTurn
                    ? `🎯 YOUR SHOT — ${match.players[enemyIdx].name.toUpperCase()}’S WATERS`
                    : `${match.players[enemyIdx].name.toUpperCase()}’S WATERS`
                }
                interactive={isMyTurn}
                onTapCell={(cell) => socket.emit('duo:action', { type: 'FIRE', cell })}
              />
            ) : (
              <SonarGrid
                gridSize={view.gridSize}
                board={view.boards[myIdx]}
                title="YOUR FLEET WATERS"
                interactive={false}
              />
            )
          ) : (
            /* Spoiler-free Dual Sonar Boards for Spectators! */
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <SonarGrid
                gridSize={view.gridSize}
                board={view.boards[0]}
                title={`${match.players[0].name.toUpperCase()}’S WATERS`}
                interactive={false}
              />
              <SonarGrid
                gridSize={view.gridSize}
                board={view.boards[1]}
                title={`${match.players[1].name.toUpperCase()}’S WATERS`}
                interactive={false}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}