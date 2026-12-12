// Their two faces, drawn flat for the who's-who card, in the colours of
// docs/design/art-style.md. Only decoration: their names are beside them.
// Like the pictures along the top, they're finished drawings, so their
// colours are in them and not in the config.

const face = (inside: string): string => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${inside}</svg>`;

export const FACES = {
  // A messy tuft, a cream face, dark patches slanting down and out, sleepy eyes and half a smile.
  mando: face(
    '<path d="M22 14q-1-9 6-10 1 4 4 4 2-6 9-5-1 4 2 5-2 6-8 7z" fill="#7A6757"/>' +
      '<circle cx="32" cy="35" r="25" fill="#8A7766"/>' +
      '<ellipse cx="32" cy="38" rx="19.5" ry="17.5" fill="#EADFCB"/>' +
      '<ellipse cx="21.5" cy="36" rx="8.5" ry="6" transform="rotate(-28 21.5 36)" fill="#4B3A2F"/>' +
      '<ellipse cx="42.5" cy="36" rx="8.5" ry="6" transform="rotate(28 42.5 36)" fill="#4B3A2F"/>' +
      '<path d="M19 35h8a4 4 0 0 1-8 0zM37 35h8a4 4 0 0 1-8 0z" fill="#FFFFFF"/>' +
      '<path d="M21.5 35h4a2 2.3 0 0 1-4 0zM38.5 35h4a2 2.3 0 0 1-4 0z" fill="#3A2C24"/>' +
      '<circle cx="17.5" cy="45" r="3" fill="#F4A6A0" opacity=".6"/><circle cx="46.5" cy="45" r="3" fill="#F4A6A0" opacity=".6"/>' +
      '<ellipse cx="32" cy="42" rx="4.5" ry="3.2" fill="#3A2C24"/>' +
      '<path d="M25 48q8 5.5 15-1" fill="none" stroke="#3A2C24" stroke-width="1.8" stroke-linecap="round"/>',
  ),
  // Soft horns, two round spines, big shiny eyes, a paler snout and pink cheeks.
  kimi: face(
    '<path d="M15 23Q6 14 11 6q9 3 13 12zM49 23q9-9 4-17-9 3-13 12z" fill="#7B5CCB"/>' +
      '<circle cx="32" cy="9" r="5" fill="#8B6BDA"/><circle cx="32" cy="15" r="5.5" fill="#8B6BDA"/>' +
      '<ellipse cx="32" cy="37" rx="25" ry="22.5" fill="#5C7FE8"/>' +
      '<ellipse cx="32" cy="47" rx="13" ry="9" fill="#7E9BF0"/>' +
      '<ellipse cx="20" cy="35" rx="6.5" ry="8" fill="#23284F"/><ellipse cx="44" cy="35" rx="6.5" ry="8" fill="#23284F"/>' +
      '<circle cx="22" cy="31.5" r="2.5" fill="#FFFFFF"/><circle cx="46" cy="31.5" r="2.5" fill="#FFFFFF"/>' +
      '<circle cx="18" cy="38.5" r="1.2" fill="#FFFFFF"/><circle cx="42" cy="38.5" r="1.2" fill="#FFFFFF"/>' +
      '<circle cx="12.5" cy="45" r="3.2" fill="#F4A6C6"/><circle cx="51.5" cy="45" r="3.2" fill="#F4A6C6"/>' +
      '<circle cx="28.5" cy="44" r="1" fill="#2B3470"/><circle cx="35.5" cy="44" r="1" fill="#2B3470"/>' +
      '<path d="M27.5 49q4.5 3.5 9 0" fill="none" stroke="#2B3470" stroke-width="1.8" stroke-linecap="round"/>',
  ),
} as const;
