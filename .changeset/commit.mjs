export default {
  getVersionMessage({ releases }) {
    const tags = releases.filter((release) => release.type !== 'none').map(({ name, newVersion }) => `${name}@${newVersion}`);
    return tags.length === 1 ? `chore(release): ${tags[0]}` : `chore(release): version packages\n\n- ${tags.join('\n- ')}`;
  },
};
