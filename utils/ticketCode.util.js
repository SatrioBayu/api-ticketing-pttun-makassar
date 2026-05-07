module.exports = () => {
  const date = new Date();
  const year = date.getFullYear();
  const timestamp = Date.now().toString().slice(-6);

  return `TCK-${year}-${timestamp}`;
};
