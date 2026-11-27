package com.supportportal.scheduler;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.kafka.enabled", havingValue = "true")
public class KafkaEventListener {
    private static final Logger log = LoggerFactory.getLogger(KafkaEventListener.class);

    @KafkaListener(
            topics = {
                    "${app.kafka.topic.user-events:user-events}",
                    "${app.kafka.topic.pg-events:pg-events}",
                    "${app.kafka.topic.payment-events:payment-events}",
                    "${app.kafka.topic.occupancy-events:occupancy-events}"
            },
            groupId = "${app.kafka.consumer.group:scheduler-service}")
    public void onEvent(ConsumerRecord<String, String> record) {
        log.info("Received event topic={} key={} payload={}",
                record.topic(), record.key(), record.value());
    }
}
