package com.muluctech.consultorio.integrations;

import com.muluctech.consultorio.integrations.WhatsappDtos.*;
import com.muluctech.consultorio.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/integraciones/whatsapp")
public class WhatsappController {

    private final WhatsappService service;

    public WhatsappController(WhatsappService service) {
        this.service = service;
    }

    @GetMapping("/config")
    public WhatsappConfigDto obtenerConfig() {
        return service.obtenerConfigPublica();
    }

    @PutMapping("/config")
    public WhatsappConfigDto guardarConfig(@Valid @RequestBody SaveWhatsappConfigRequest req,
                                           @AuthenticationPrincipal AuthenticatedUser admin) {
        return service.guardarConfig(req, admin != null ? admin.personalId() : null);
    }

    @PostMapping("/probar")
    public WhatsappSendResultDto enviarPrueba(@Valid @RequestBody TestWhatsappRequest req) {
        return service.enviarMensajePrueba(req.telefonoDestino());
    }

    @PostMapping("/ejecutar-ahora")
    public Map<String, Object> ejecutarAhora() {
        return service.procesarRecordatoriosPendientes();
    }

    @GetMapping("/logs")
    public List<WhatsappLogDto> logs() {
        return service.listarLogsRecientes();
    }
}
