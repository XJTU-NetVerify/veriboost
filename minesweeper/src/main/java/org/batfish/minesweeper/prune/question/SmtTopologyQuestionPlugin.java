package org.batfish.minesweeper.prune.question;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.google.auto.service.AutoService;
import org.batfish.common.Answerer;
import org.batfish.common.NetworkSnapshot;
import org.batfish.common.plugin.IBatfish;
import org.batfish.common.plugin.Plugin;
import org.batfish.datamodel.answers.AnswerElement;
import org.batfish.datamodel.answers.StringAnswerElement;
import org.batfish.datamodel.questions.Question;
import org.batfish.minesweeper.Graph;
import org.batfish.minesweeper.prune.util.EchartGraph;
import org.batfish.minesweeper.question.HeaderLocationQuestion;
import org.batfish.question.QuestionPlugin;
import org.jgrapht.alg.util.Pair;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;

@AutoService(Plugin.class)
public class SmtTopologyQuestionPlugin extends QuestionPlugin {

    @Override
    protected Answerer createAnswerer(Question question, IBatfish batfish) {
        return new SmtTopologyQuestionPlugin.TopologyAnswerer(question, batfish);
    }
    @Override
    protected Question createQuestion() {
        return new SmtTopologyQuestionPlugin.TopologyQuestion();
    }


    public static class TopologyAnswerer extends Answerer {

        public TopologyAnswerer(Question question, IBatfish batfish) {
            super(question, batfish);
        }

        @Override
        public AnswerElement answer(NetworkSnapshot snapshot) {
            HashSet<Pair<String, String>> links = new HashSet<>();
            Graph graph = new Graph(_batfish, snapshot);
            graph.getEdgeMap().forEach((node, edges) -> edges.forEach(edge -> {
                if (!edge.isAbstract() && edge.getPeer() != null) {
                    links.add(new Pair<>(edge.getRouter(), edge.getPeer()));
                }
            }));
            String topologyPath = ((TopologyQuestion) _question).getTopologyPath();
            EchartGraph.draw(links, topologyPath);
            writeTopologyText(graph, topologyPath);
            return new StringAnswerElement("draw topology successfully");
        }

        private void writeTopologyText(Graph graph, String topologyPath) {
            List<String> lines = new ArrayList<>();
            graph.getEdgeMap().forEach((node, edges) -> edges.forEach(edge -> {
                if (!edge.isAbstract()
                        && edge.getPeer() != null
                        && edge.getStart() != null
                        && edge.getEnd() != null) {
                    lines.add(String.format("<%s:%s, %s:%s>",
                            edge.getRouter(),
                            edge.getStart().getName(),
                            edge.getPeer(),
                            edge.getEnd().getName()));
                }
            }));

            Collections.sort(lines);
            Path targetDirectory = resolveTopologyDirectory(topologyPath);
            Path topologyTextFile = targetDirectory.resolve("topology.txt");
            try {
                Files.createDirectories(targetDirectory);
                Files.write(topologyTextFile, lines, StandardCharsets.UTF_8);
            } catch (IOException e) {
                throw new RuntimeException("Failed to write topology.txt to " + topologyTextFile, e);
            }
        }

        private Path resolveTopologyDirectory(String topologyPath) {
            if (topologyPath == null || topologyPath.isEmpty()) {
                return Paths.get(".");
            }
            Path outputPath = Paths.get(topologyPath);
            Path fileName = outputPath.getFileName();
            if (fileName != null && fileName.toString().contains(".")) {
                return outputPath.getParent() == null ? Paths.get(".") : outputPath.getParent();
            }
            return outputPath;
        }
    }

    public static class TopologyQuestion extends HeaderLocationQuestion {
        private static final String DEFAULT_TOPOLOGY_PATH = "";

        private static final String PROP_TOPOLOGY_PATH = "topologyPath";

        private String _topologyPath;

        public TopologyQuestion() {
            super();
            _topologyPath= DEFAULT_TOPOLOGY_PATH;
        }

        @JsonProperty(PROP_TOPOLOGY_PATH)
        public String getTopologyPath() {
            return _topologyPath;
        }

        @JsonProperty(PROP_TOPOLOGY_PATH)
        public void setTopologyPath(String topologyPath) {
            _topologyPath = topologyPath;
        }

        @Override
        public boolean getDataPlane() {
            return false;
        }

        @Override
        public String getName() {
            return "smt-topology";
        }
    }

}
