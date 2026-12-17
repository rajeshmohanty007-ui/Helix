const Type = ({ text, delay = 0, gradient = false, as = "h1" }) => {
  const Tag = as;
  return (
    <div className="relative">
      <Tag
        style={
          delay
            ? { animationDelay: `${delay * 250}ms`, animationFillMode: "both" }
            : undefined
        }
        className={`
          inline-block
          whitespace-normal sm:whitespace-nowrap
          font-black
          tracking-tight
          text-3xl sm:text-5xl
          md:text-7xl
          leading-tight
          animate-in fade-in slide-in-from-bottom-2 duration-500
          ${
            gradient
              ? "bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent"
              : "text-white"
          }
        `}
      >
        {text}
      </Tag>
    </div>
  );
};

export default Type;
