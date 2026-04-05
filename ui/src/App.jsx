import { useCallback, useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Card,
  Field,
  Flex,
  Heading,
  HStack,
  Icon,
  NativeSelect,
  Separator,
  Spinner,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { FiArrowRight, FiInfo, FiMessageCircle, FiMic, FiSettings, FiStar, FiVolume2 } from "react-icons/fi";
import { consumeOllamaStream } from "./streamOllama.js";
import modelsConfig from "../../config/ollama-models.json";

const API_CHAT = "/chat";

function MessageBubble({ role, children, pending }) {
  const isUser = role === "user";
  return (
    <Box
      alignSelf={isUser ? "flex-end" : "flex-start"}
      maxW="85%"
      px={3}
      py={2}
      borderRadius="lg"
      bg={isUser ? "blue.solid" : "bg.muted"}
      color={isUser ? "blue.contrast" : "fg"}
    >
      <HStack gap={2} align="center" mb={1}>
        <Badge size="sm" variant={isUser ? "solid" : "subtle"} colorPalette={isUser ? "blue" : "gray"}>
          {isUser ? "You" : "Assistant"}
        </Badge>
      </HStack>
      {pending ? (
        <HStack gap={2} fontSize="sm">
          <Spinner size="sm" />
          <Text color="fg.muted">Thinking…</Text>
        </HStack>
      ) : (
        <Text fontSize="sm" whiteSpace="pre-wrap" wordBreak="break-word">
          {children}
        </Text>
      )}
    </Box>
  );
}

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const modelOptionsFromConfig = Array.isArray(modelsConfig.models) ? modelsConfig.models : [];
  const defaultModelFromConfig = typeof modelsConfig.defaultModel === "string" ? modelsConfig.defaultModel : modelOptionsFromConfig[0] || "";
  const [modelOptions] = useState(modelOptionsFromConfig);
  const [model, setModel] = useState(
    modelOptionsFromConfig.includes(defaultModelFromConfig)
      ? defaultModelFromConfig
      : modelOptionsFromConfig[0] || ""
  );
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recognitionActive, setRecognitionActive] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speeching, setSpeeching] = useState(false);
  const [speechError, setSpeechError] = useState(null);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const listEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, preview, scrollToBottom]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => {
      setRecognitionActive(true);
      setSpeechError(null);
    };

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setInput(transcript);
      if (event.results[event.results.length - 1].isFinal) {
        recognition.stop();
      }
    };

    recognition.onend = () => {
      setRecognitionActive(false);
    };

    const getRecognitionErrorMessage = (error) => {
      if (!error) return "Speech recognition error";
      switch (error) {
        case "aborted":
          return "Speech recognition was aborted.";
        case "audio-capture":
          return "No microphone was found. Check your device input and try again.";
        case "not-allowed":
          return "Microphone access was denied. Please allow microphone use in your browser.";
        case "service-not-allowed":
          return "Microphone access is blocked by browser or OS settings.";
        case "network":
          return "Speech recognition network error. Check your internet connection and browser permissions.";
        case "no-speech":
          return "No speech was detected. Please speak clearly and try again.";
        case "no-match":
          return "Speech was not recognized. Please try again.";
        default:
          return `Speech recognition error: ${error}`;
      }
    };

    recognition.onerror = (event) => {
      setSpeechError(getRecognitionErrorMessage(event.error));
      setRecognitionActive(false);
    };

    recognitionRef.current = recognition;
    setSpeechSupported(true);

    return () => {
      recognition.stop?.();
    };
  }, []);

  useEffect(() => {
    if (!window.speechSynthesis) return;

    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);
      if (!selectedVoice && availableVoices.length > 0) {
        setSelectedVoice(availableVoices[0].name);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [selectedVoice]);

  const speakText = (text) => {
    if (!window.speechSynthesis) {
      setSpeechError("Speech synthesis is not supported in this browser.");
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    const voice = voices.find((voiceItem) => voiceItem.name === selectedVoice);
    if (voice) {
      utterance.voice = voice;
    }
    utterance.onstart = () => setSpeeching(true);
    utterance.onend = () => setSpeeching(false);
    utterance.onerror = (event) => {
      setSpeechError(event.error || "Speech synthesis error");
      setSpeeching(false);
    };

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const getLatestAssistantText = () => {
    const assistantMessages = messages.filter((msg) => msg.role === "assistant");
    return assistantMessages.length ? assistantMessages[assistantMessages.length - 1].text : preview;
  };

  const handleSpeakResponse = () => {
    const text = getLatestAssistantText();
    if (!text) {
      setSpeechError("No assistant response available to read aloud.");
      return;
    }
    setSpeechError(null);
    speakText(text);
  };

  const startVoiceInput = () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    setSpeechError(null);
    try {
      recognition.start();
    } catch (error) {
      setSpeechError("Unable to start speech recognition. Please refresh and try again.");
    }
  };

  async function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || loading || !model) return;

    const modelName = model.trim();
    setInput("");
    const userId = crypto.randomUUID();
    const assistantId = crypto.randomUUID();

    setMessages((m) => [
      ...m,
      { id: userId, role: "user", text: trimmed },
      { id: assistantId, role: "assistant", text: "" },
    ]);
    setPreview("");
    setLoading(true);

    try {
      const res = await fetch(API_CHAT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, model: modelName }),
      });

      if (!res.ok) {
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const data = await res.json();
          const err = typeof data.error === "string" ? data.error : res.statusText;
          throw new Error(err || `Request failed (${res.status})`);
        }
        throw new Error(`Request failed (${res.status})`);
      }

      await consumeOllamaStream(res, {
        onToken: (acc) => {
          setPreview(acc);
          setMessages((m) =>
            m.map((row) => (row.id === assistantId ? { ...row, text: acc } : row))
          );
        },
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Something went wrong.";
      setMessages((m) =>
        m.map((row) =>
          row.id === assistantId ? { ...row, text: `Error: ${errMsg}` } : row
        )
      );
      setPreview("");
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  async function copyPreview() {
    if (!preview) return;
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard may be unavailable in non-secure contexts */
    }
  }

  return (
    <Box
      minH="100dvh"
      bgGradient="linear(to-br, blue.950, gray.950)"
      color="white"
    >
      <Flex direction="column" maxW="1400px" mx="auto" minH="100dvh" p={{ base: 4, md: 6 }} gap={4}>
        <Box
          bg="whiteAlpha.100"
          borderRadius="3xl"
          p={{ base: 6, md: 8 }}
          border="1px"
          borderColor="whiteAlpha.100"
          boxShadow="2xl"
          backdropFilter="blur(12px)"
        >
          <HStack spacing={4} align="center" mb={4}>
            <Box bg="cyan.400" borderRadius="full" p={3} color="white">
              <Icon as={FiMessageCircle} boxSize={5} />
            </Box>
            <Box>
              <Heading size="xl" letterSpacing="tight">
                Local AI Chat
              </Heading>
              <Text color="cyan.100" mt={1} fontSize="sm">
                A polished local chat experience for Ollama models with streaming responses and a modern UI.
              </Text>
            </Box>
          </HStack>

          <HStack spacing={3} flexWrap="wrap" gap={3}>
            <Badge colorScheme="cyan" variant="subtle" px={3} py={2} borderRadius="full">
              <Icon as={FiStar} mr={2} /> Modern design
            </Badge>
            <Badge colorScheme="blue" variant="subtle" px={3} py={2} borderRadius="full">
              <Icon as={FiSettings} mr={2} /> Local Ollama models
            </Badge>
            <Badge colorScheme="teal" variant="subtle" px={3} py={2} borderRadius="full">
              <Icon as={FiInfo} mr={2} /> Streaming chat
            </Badge>
          </HStack>
        </Box>

        <Flex
          direction={{ base: "column", lg: "row" }}
          align="stretch"
          gap={4}
          flex="1"
          minH={{ base: "auto", lg: "0" }}
        >
          <Card.Root
            flex={{ base: "none", lg: "1" }}
            minH={{ base: "360px", lg: "520px" }}
            display="flex"
            flexDirection="column"
            bg="whiteAlpha.100"
            border="1px"
            borderColor="whiteAlpha.100"
            boxShadow="2xl"
          >
            <Card.Header>
              <Card.Title fontSize="md">Conversation</Card.Title>
              <Card.Description fontSize="sm">Press Enter to send · Shift+Enter for a new line</Card.Description>
            </Card.Header>
            <Separator />
            <Card.Body flex="1" display="flex" flexDirection="column" gap={3} overflow="hidden" py={4}>
              <Box flex="1" overflowY="auto" px={1}>
                {messages.length === 0 ? (
                  <Text color="fg.muted" fontSize="sm" textAlign="center" py={10}>
                    No messages yet. Choose your Ollama model and start chatting.
                  </Text>
                ) : (
                  <VStack gap={3} align="stretch" pb={2}>
                    {messages.map((msg) => (
                      <MessageBubble
                        key={msg.id}
                        role={msg.role}
                        pending={
                          loading && msg.role === "assistant" && msg.text === ""
                        }
                      >
                        {msg.text}
                      </MessageBubble>
                    ))}
                    <div ref={listEndRef} />
                  </VStack>
                )}
              </Box>

              <Field.Root>
                <Field.Label fontWeight="medium">
                  <HStack spacing={2} align="center">
                    <Icon as={FiSettings} boxSize={4} color="cyan.200" />
                    <Text>Ollama model</Text>
                  </HStack>
                </Field.Label>
                <NativeSelect.Root disabled={loading || modelOptions.length === 0} size="sm">
                  <NativeSelect.Field
                    fontFamily="mono"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  >
                    {modelOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
                <Field.HelperText>
                  List is read from{" "}
                  <Text as="span" fontFamily="mono">
                    config/ollama-models.json
                  </Text>
                  . Run <Text as="span" fontFamily="mono">./setup.sh</Text> to pull these models in Docker.
                </Field.HelperText>
              </Field.Root>

              <Field.Root>
                <Field.Label fontWeight="medium">
                  <HStack spacing={2} align="center">
                    <Icon as={FiInfo} boxSize={4} color="cyan.200" />
                    <Text>Message</Text>
                  </HStack>
                </Field.Label>
                <Textarea
                  maxH="160px"
                  placeholder="Ask anything…"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  rows={3}
                />
                <HStack spacing={2} mt={3} flexWrap="wrap">
                  <Field.Root flex="1">
                    <Field.Label fontWeight="medium">Voice</Field.Label>
                    <NativeSelect.Root size="sm" disabled={voices.length === 0}>
                      <NativeSelect.Field
                        fontFamily="mono"
                        value={selectedVoice}
                        onChange={(e) => setSelectedVoice(e.target.value)}
                      >
                        {voices.map((voice) => (
                          <option key={voice.name} value={voice.name}>
                            {voice.name} {voice.lang ? `(${voice.lang})` : ""}
                          </option>
                        ))}
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Field.Root>

                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Icon as={FiMic} />}
                    onClick={startVoiceInput}
                    disabled={!speechSupported || recognitionActive}
                  >
                    {recognitionActive ? "Listening..." : "Use mic"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Icon as={FiVolume2} />}
                    onClick={handleSpeakResponse}
                    disabled={speeching || (!preview && !messages.some((msg) => msg.role === "assistant"))}
                  >
                    {speeching ? "Speaking..." : "Read response"}
                  </Button>
                </HStack>
                {speechError ? (
                  <Text color="red.300" fontSize="sm" mt={2}>
                    {speechError}
                  </Text>
                ) : null}
                <Field.HelperText>
                  The Node server forwards requests to Ollama (override URL with env{" "}
                  <Text as="span" fontFamily="mono">
                    OLLAMA_BASE_URL
                  </Text>
                  , default http://localhost:11434).
                </Field.HelperText>
              </Field.Root>

              <Button
                colorPalette="blue"
                size="lg"
                leftIcon={<Icon as={FiArrowRight} />}
                onClick={handleSend}
                loading={loading}
                disabled={!input.trim() || !model}
              >
                Send message
              </Button>
            </Card.Body>
          </Card.Root>

          <Card.Root
            flex={{ base: "none", lg: "1.2" }}
            minH={{ base: "280px", lg: "520px" }}
            display="flex"
            flexDirection="column"
            bg="whiteAlpha.100"
            border="1px"
            borderColor="whiteAlpha.100"
            boxShadow="2xl"
          >
            <Card.Header>
              <HStack justify="space-between" align="flex-start" flexWrap="wrap" gap={2}>
                <Box>
                  <HStack align="center" spacing={2}>
                    <Icon as={FiStar} boxSize={4} color="cyan.300" />
                    <Card.Title fontSize="md">Stream</Card.Title>
                  </HStack>
                  <Card.Description fontSize="sm">Same text as the assistant message, for copying</Card.Description>
                </Box>
                <Button size="sm" variant="outline" onClick={copyPreview} disabled={!preview}>
                  {copied ? "Copied" : "Copy"}
                </Button>
              </HStack>
            </Card.Header>
            <Separator />
            <Card.Body flex="1" overflow="hidden" display="flex" flexDirection="column" py={4}>
              <Box
                flex="1"
                overflow="auto"
                borderRadius="md"
                borderWidth="1px"
                bg="bg.muted"
                p={4}
                fontFamily="mono"
                fontSize="sm"
                whiteSpace="pre-wrap"
                wordBreak="break-word"
                lineHeight="tall"
              >
                {preview || (
                  <Text as="span" color="fg.muted">
                    Assistant output will stream here.
                  </Text>
                )}
              </Box>
            </Card.Body>
          </Card.Root>
        </Flex>
      </Flex>
    </Box>
  );
}
