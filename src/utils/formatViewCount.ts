const formatViewCount = (count: number) => {
  if (count >= 1000000) {
    return `${Math.floor(count / 1000000)}M`;
  }

  if (count >= 1000) {
    return `${Math.floor(count / 1000)}K`;
  }

  return count.toString();
};

export { formatViewCount };
