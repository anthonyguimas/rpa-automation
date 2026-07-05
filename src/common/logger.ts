import pino from "pino";

export const logger = pino({
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true,
      customColors: "error:red,warn:yellow,info:green,debug:gray",
      translateTime: "SYS:HH:MM:ss",
      ignore: "pid,hostname",
    },
  },
});
