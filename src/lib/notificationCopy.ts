// Only app-authored templates are translated. Interpolated names and order IDs stay verbatim.
const templates: Record<string, Record<string, string>> = {
  "Konsoliss package confirmed": {
    "fr": "Colis Konsoliss confirmé",
    "ht": "Pake Konsoliss konfime",
    "es": "Paquete Konsoliss confirmado",
    "zh-Hans": "Konsoliss 包裹已确认"
  },
  "Your carrier and warehouse delivery details have been verified.": {
    "fr": "Votre transporteur et les détails de livraison à l’entrepôt ont été vérifiés.",
    "ht": "Yo verifye transpòtè ak detay livrezon depo ou.",
    "es": "Se verificaron el transportista y los datos de entrega al almacén.",
    "zh-Hans": "快递及仓库配送信息已核验。"
  },
  "Konsoliss package not confirmed": {
    "fr": "Colis Konsoliss non confirmé",
    "ht": "Pake Konsoliss pa konfime",
    "es": "Paquete Konsoliss no confirmado",
    "zh-Hans": "Konsoliss 包裹未确认"
  },
  "The delivery details could not be verified. Declared space has been released.": {
    "fr": "La livraison n’a pas pu être vérifiée. L’espace déclaré a été libéré.",
    "ht": "Yo pa t ka verifye livrezon an. Espas deklare a disponib ankò.",
    "es": "No se pudieron verificar los datos de entrega. Se liberó el espacio declarado.",
    "zh-Hans": "无法核验配送信息，申报占用空间已释放。"
  },
  "Konsoliss registration cancelled": {
    "fr": "Enregistrement Konsoliss annulé",
    "ht": "Enskripsyon Konsoliss anile",
    "es": "Registro Konsoliss cancelado",
    "zh-Hans": "Konsoliss 登记已取消"
  },
  "Your pending declaration was cancelled; its declared space is available again.": {
    "fr": "Votre déclaration en attente a été annulée ; l’espace est de nouveau disponible.",
    "ht": "Deklarasyon ki t ap tann lan anile; espas la disponib ankò.",
    "es": "Tu declaración pendiente fue cancelada; el espacio vuelve a estar disponible.",
    "zh-Hans": "待处理申报已取消，申报空间重新可用。"
  },
  "Package received at warehouse": {
    "fr": "Colis reçu à l’entrepôt",
    "ht": "Depo a resevwa pake a",
    "es": "Paquete recibido en almacén",
    "zh-Hans": "包裹已入库"
  },
  "Your package has been physically received and measured.": {
    "fr": "Votre colis a été réceptionné et mesuré physiquement.",
    "ht": "Yo resevwa epi mezire pake ou fizikman.",
    "es": "Tu paquete fue recibido y medido físicamente.",
    "zh-Hans": "包裹已实际签收并测量。"
  },
  "New package photos": {
    "fr": "Nouvelles photos du colis",
    "ht": "Nouvo foto pake a",
    "es": "Nuevas fotos del paquete",
    "zh-Hans": "新包裹照片"
  },
  "Warehouse evidence is available in your package details.": {
    "fr": "Les preuves de l’entrepôt sont disponibles dans les détails du colis.",
    "ht": "Prèv depo a disponib nan detay pake ou.",
    "es": "La evidencia del almacén está disponible en los detalles de tu paquete.",
    "zh-Hans": "仓库凭证可在包裹详情中查看。"
  },
  "Warehouse service quote ready": {
    "fr": "Devis du service prêt",
    "ht": "Devis sèvis depo a pare",
    "es": "Cotización del servicio lista",
    "zh-Hans": "仓库服务报价已就绪"
  },
  "Review the service scope and price before approving Wallet payment.": {
    "fr": "Vérifiez le service et le prix avant d’approuver le paiement Wallet.",
    "ht": "Verifye detay ak pri sèvis la anvan ou apwouve peman Wallet la.",
    "es": "Revisa el alcance y el precio antes de aprobar el pago con Wallet.",
    "zh-Hans": "批准钱包付款前请核对服务范围及价格。"
  },
  "Warehouse service payment confirmed": {
    "fr": "Paiement du service confirmé",
    "ht": "Peman sèvis depo konfime",
    "es": "Pago del servicio confirmado",
    "zh-Hans": "仓库服务付款已确认"
  },
  "Your Wallet payment was recorded. The warehouse may now perform the requested work.": {
    "fr": "Votre paiement Wallet a été enregistré. L’entrepôt peut maintenant effectuer le service.",
    "ht": "Peman Wallet ou anrejistre. Depo a kapab fè travay ou mande a kounye a.",
    "es": "Se registró tu pago con Wallet. El almacén ya puede realizar el servicio solicitado.",
    "zh-Hans": "钱包付款已记录，仓库现在可以执行所申请的服务。"
  },
  "Package verification completed": {
    "fr": "Vérification du colis terminée",
    "ht": "Verifikasyon pake fini",
    "es": "Verificación del paquete completada",
    "zh-Hans": "包裹验货已完成"
  },
  "Your warehouse inspection is complete. View your package details.": {
    "fr": "L’inspection de votre colis est terminée. Consultez ses détails.",
    "ht": "Enspeksyon pake ou fini. Gade detay pake a.",
    "es": "La inspección de tu paquete terminó. Consulta sus detalles.",
    "zh-Hans": "仓库验货已完成，请查看包裹详情。"
  },
  "Package repacking completed": {
    "fr": "Reconditionnement du colis terminé",
    "ht": "Re-anbalaj pake fini",
    "es": "Reembalaje del paquete completado",
    "zh-Hans": "包裹重新打包已完成"
  },
  "Your package has been repacked. View its updated measurements and evidence.": {
    "fr": "Votre colis a été reconditionné. Consultez les nouvelles mesures et les preuves.",
    "ht": "Yo re-anbale pake ou. Gade nouvo mezi ak prèv yo.",
    "es": "Tu paquete fue reembalado. Consulta las nuevas medidas y evidencias.",
    "zh-Hans": "包裹已重新打包，请查看更新后的测量及凭证。"
  },
  "Warehouse service cancelled": {
    "fr": "Service d’entrepôt annulé",
    "ht": "Sèvis depo anile",
    "es": "Servicio de almacén cancelado",
    "zh-Hans": "仓库服务已取消"
  },
  "The unpaid service request has been cancelled.": {
    "fr": "La demande de service non payée a été annulée.",
    "ht": "Demann sèvis ki poko peye a anile.",
    "es": "La solicitud de servicio impaga fue cancelada.",
    "zh-Hans": "未付款服务申请已取消。"
  },
  "Warehouse service refunded": {
    "fr": "Service d’entrepôt remboursé",
    "ht": "Sèvis depo ranbouse",
    "es": "Servicio de almacén reembolsado",
    "zh-Hans": "仓库服务已退款"
  },
  "The cancelled service fee has been returned to your Wantiss Wallet.": {
    "fr": "Les frais du service annulé ont été recrédités sur votre Wantiss Wallet.",
    "ht": "Frè sèvis anile a retounen nan Wantiss Wallet ou.",
    "es": "Los cargos del servicio cancelado se devolvieron a tu Wantiss Wallet.",
    "zh-Hans": "取消服务的费用已退回您的 Wantiss 钱包。"
  },
  "Supplier return quote ready": {
    "fr": "Devis de retour au fournisseur prêt",
    "ht": "Devis retou bay founisè pare",
    "es": "Cotización de devolución lista",
    "zh-Hans": "供应商退货报价已就绪"
  },
  "Review the service and shipping fees. Payment is required before handover.": {
    "fr": "Vérifiez les frais de service et de transport. Le paiement est requis avant la remise.",
    "ht": "Verifye frè sèvis ak transpò. Peman obligatwa anvan remiz.",
    "es": "Revisa los cargos de servicio y envío. El pago es obligatorio antes de la entrega.",
    "zh-Hans": "请核对服务费和运费，交接前必须付款。"
  },
  "Supplier return payment confirmed": {
    "fr": "Paiement du retour au fournisseur confirmé",
    "ht": "Peman retou bay founisè konfime",
    "es": "Pago de devolución confirmado",
    "zh-Hans": "供应商退货付款已确认"
  },
  "The return service and quoted shipping are paid. Outstanding storage charges must also be settled.": {
    "fr": "Le retour et le transport sont payés. Tout solde de stockage doit aussi être réglé.",
    "ht": "Sèvis retou ak transpò peye. Fòk ou peye frè depo ki rete yo tou.",
    "es": "El servicio de devolución y el envío están pagados. También deben liquidarse los cargos de almacenaje pendientes.",
    "zh-Hans": "退货服务费及报价运费已支付，尚欠仓储费也须结清。"
  },
  "Package handed to return courier": {
    "fr": "Colis remis au transporteur de retour",
    "ht": "Pake remèt transpòtè retou",
    "es": "Paquete entregado al transportista de devolución",
    "zh-Hans": "包裹已交给退货快递"
  },
  "The warehouse recorded the actual return handover.": {
    "fr": "L’entrepôt a enregistré la remise effective du retour.",
    "ht": "Depo a anrejistre remiz retou reyèl la.",
    "es": "El almacén registró la entrega real de devolución.",
    "zh-Hans": "仓库已记录实际退货交接。"
  },
  "Supplier return cancelled": {
    "fr": "Retour fournisseur annulé",
    "ht": "Retou bay founisè anile",
    "es": "Devolución al proveedor cancelada",
    "zh-Hans": "供应商退货已取消"
  },
  "Your unpaid return request was cancelled.": {
    "fr": "Votre demande de retour non payée a été annulée.",
    "ht": "Demann retou ou ki poko peye a anile.",
    "es": "Tu solicitud de devolución impaga fue cancelada.",
    "zh-Hans": "您的未付款退货申请已取消。"
  },
  "Package moved for consolidation": {
    "fr": "Colis transféré pour consolidation",
    "ht": "Pake deplase pou konsolidasyon",
    "es": "Paquete trasladado para consolidación",
    "zh-Hans": "包裹已移至集运"
  },
  "Your package has moved out of warehouse storage for consolidation.": {
    "fr": "Votre colis a quitté le stockage pour la consolidation.",
    "ht": "Pake ou soti nan depo pou konsolidasyon.",
    "es": "Tu paquete salió del almacén para consolidación.",
    "zh-Hans": "包裹已移出仓库存储进行集运。"
  },
  "Package loaded into container": {
    "fr": "Colis chargé dans le conteneur",
    "ht": "Pake chaje nan kontenè",
    "es": "Paquete cargado en el contenedor",
    "zh-Hans": "包裹已装入集装箱"
  },
  "The warehouse recorded physical loading into the assigned container.": {
    "fr": "L’entrepôt a enregistré le chargement physique dans le conteneur attribué.",
    "ht": "Depo a anrejistre chajman fizik nan kontenè ki asiyen an.",
    "es": "El almacén registró la carga física en el contenedor asignado.",
    "zh-Hans": "仓库已记录实际装入指定集装箱。"
  },
  "Free storage ends soon": {
    "fr": "Le stockage gratuit se termine bientôt",
    "ht": "Depo gratis ap fini byento",
    "es": "El almacenaje gratuito termina pronto",
    "zh-Hans": "免费仓储即将结束"
  },
  "After 45 days, customer-caused storage delays may incur fees. View your package.": {
    "fr": "Après 45 jours, les retards imputables au client peuvent être facturés. Consultez votre colis.",
    "ht": "Apre 45 jou, reta kliyan lakòz ka gen frè. Gade pake ou.",
    "es": "Después de 45 días, las demoras atribuibles al cliente pueden generar cargos. Consulta tu paquete.",
    "zh-Hans": "45天后，客户原因造成的仓储延迟可能产生费用，请查看包裹。"
  },
  "Warehouse storage fee due": {
    "fr": "Frais de stockage à payer",
    "ht": "Frè depo pou peye",
    "es": "Tarifa de almacenaje pendiente",
    "zh-Hans": "仓储费待支付"
  },
  "Review your accrued storage fees. Payment is required before dispatch or return.": {
    "fr": "Consultez les frais accumulés. Le paiement est requis avant l’expédition ou le retour.",
    "ht": "Verifye frè depo akimile yo. Peman obligatwa anvan ekspedisyon oswa retou.",
    "es": "Revisa los cargos acumulados de almacenaje. El pago es obligatorio antes del envío o devolución.",
    "zh-Hans": "请查看累计仓储费，发运或退货前须支付。"
  },
  "Warehouse storage payment confirmed": {
    "fr": "Paiement des frais de stockage confirmé",
    "ht": "Peman frè depo konfime",
    "es": "Pago de almacenaje confirmado",
    "zh-Hans": "仓储费付款已确认"
  },
  "Your Wallet payment was recorded. View the current storage balance.": {
    "fr": "Votre paiement Wallet a été enregistré. Consultez le solde de stockage.",
    "ht": "Peman Wallet ou anrejistre. Gade balans depo aktyèl la.",
    "es": "Se registró tu pago con Wallet. Consulta el saldo de almacenaje actual.",
    "zh-Hans": "钱包付款已记录，请查看当前仓储费余额。"
  },
  "Warehouse storage fee waived": {
    "fr": "Frais de stockage exonérés",
    "ht": "Frè depo egzante",
    "es": "Tarifa de almacenaje exonerada",
    "zh-Hans": "仓储费已减免"
  },
  "An authorized staff member waived the outstanding fee.": {
    "fr": "Un membre autorisé du personnel a exonéré le solde dû.",
    "ht": "Yon anplwaye otorize egzante frè ki te rete a.",
    "es": "Un miembro autorizado del personal exoneró el cargo pendiente.",
    "zh-Hans": "授权员工已减免尚欠费用。"
  },
  "Goodies order accepted": {
    "fr": "Commande Goodies acceptée",
    "ht": "Kòmand Goodies aksepte",
    "es": "Pedido de Goodies aceptado",
    "zh-Hans": "Goodies 订单已接受"
  },
  "The store accepted your order. Open the order for details.": {
    "fr": "La boutique a accepté votre commande. Ouvrez-la pour voir les détails.",
    "ht": "Boutik la aksepte kòmand ou. Ouvri kòmand lan pou wè detay yo.",
    "es": "La tienda aceptó tu pedido. Ábrelo para ver los detalles.",
    "zh-Hans": "商家已接受你的订单。请打开订单查看详情。"
  },
  "Store is preparing your Goodies order": {
    "fr": "Le magasin prépare votre commande Goodies",
    "ht": "Boutik la ap prepare kòmand Goodies ou",
    "es": "La tienda está preparando tu pedido Goodies",
    "zh-Hans": "商店正在准备您的Goodies订单"
  },
  "The store is preparing your order. Open the order to follow its progress.": {
    "fr": "La boutique prépare votre commande. Ouvrez-la pour suivre son avancement.",
    "ht": "Boutik la ap prepare kòmand ou. Ouvri kòmand lan pou swiv pwogrè li.",
    "es": "La tienda está preparando tu pedido. Ábrelo para seguir su progreso.",
    "zh-Hans": "商家正在准备你的订单。请打开订单查看进度。"
  },
  "Goodies order is ready": {
    "fr": "La commande Goodies est prête",
    "ht": "Kòmand Goodies pare",
    "es": "Pedido de Goodies listo",
    "zh-Hans": "Goodies 订单已准备好"
  },
  "Your order is ready. Open the order for pickup or delivery details.": {
    "fr": "Votre commande est prête. Ouvrez-la pour les détails du retrait ou de la livraison.",
    "ht": "Kòmand ou pare. Ouvri kòmand lan pou detay sou vin pran oswa livrezon.",
    "es": "Tu pedido está listo. Ábrelo para ver los detalles de recogida o entrega.",
    "zh-Hans": "你的订单已备妥。请打开订单查看取货或配送详情。"
  },
  "Goodies order completed": {
    "fr": "Commande Goodies terminée",
    "ht": "Kòmand Goodies fini",
    "es": "Pedido de Goodies completado",
    "zh-Hans": "Goodies 订单已完成"
  },
  "Your order is complete. Open the order to view its details or leave a review.": {
    "fr": "Votre commande est terminée. Ouvrez-la pour voir les détails ou laisser un avis.",
    "ht": "Kòmand ou fini. Ouvri kòmand lan pou wè detay li oswa kite yon evalyasyon.",
    "es": "Tu pedido se completó. Ábrelo para ver los detalles o dejar una reseña.",
    "zh-Hans": "你的订单已完成。请打开订单查看详情或留下评价。"
  },
  "Goodies order cancelled": {
    "fr": "Commande Goodies annulée",
    "ht": "Kòmand Goodies anile",
    "es": "Pedido de Goodies cancelado",
    "zh-Hans": "Goodies 订单已取消"
  },
  "Your order was cancelled. Open the order to check payment and refund details.": {
    "fr": "Votre commande a été annulée. Ouvrez-la pour consulter les informations de paiement et de remboursement.",
    "ht": "Kòmand ou anile. Ouvri kòmand lan pou verifye detay peman ak ranbousman.",
    "es": "Tu pedido se canceló. Ábrelo para consultar los detalles del pago y del reembolso.",
    "zh-Hans": "你的订单已取消。请打开订单查看付款和退款详情。"
  },
  "Your order is on its way": {
    "fr": "Votre commande est en route",
    "ht": "Kòmand ou sou wout",
    "es": "Tu pedido está en camino",
    "zh-Hans": "您的订单正在运送中"
  },
  "The store's driver is delivering your order. Open the order for details.": {
    "fr": "Le livreur de la boutique livre votre commande. Ouvrez-la pour voir les détails.",
    "ht": "Chofè boutik la ap livre kòmand ou. Ouvri kòmand lan pou wè detay yo.",
    "es": "El repartidor de la tienda está entregando tu pedido. Ábrelo para ver los detalles.",
    "zh-Hans": "商家自有配送员正在配送你的订单。请打开订单查看详情。"
  },
  "Did you receive your order?": {
    "fr": "Avez-vous reçu votre commande ?",
    "ht": "Èske ou resevwa kòmand ou an?",
    "es": "¿Recibiste tu pedido?",
    "zh-Hans": "您收到订单了吗？"
  },
  "Please open your order to confirm receipt or report a problem.": {
    "fr": "Ouvrez votre commande pour confirmer sa réception ou signaler un problème.",
    "ht": "Tanpri ouvri kòmand ou pou konfime ou resevwa li oswa rapòte yon pwoblèm.",
    "es": "Abre tu pedido para confirmar que lo recibiste o informar de un problema.",
    "zh-Hans": "请打开订单确认收货或报告问题。"
  },
  "Your report was reviewed": {
    "fr": "Votre signalement a été examiné",
    "ht": "Rapò ou revize",
    "es": "Su informe fue revisado",
    "zh-Hans": "您的报告已审核"
  },
  "Your delivery report has an update. Open the order to review the decision.": {
    "fr": "Votre signalement de livraison a été mis à jour. Ouvrez la commande pour consulter la décision.",
    "ht": "Gen yon mizajou sou rapò livrezon ou. Ouvri kòmand lan pou wè desizyon an.",
    "es": "Hay una actualización de tu informe de entrega. Abre el pedido para consultar la decisión.",
    "zh-Hans": "你的配送问题报告有新进展。请打开订单查看处理决定。"
  },
  "Courier accepted your order": {
    "fr": "Le livreur a accepté votre commande",
    "ht": "Livrè a aksepte kòmand ou a",
    "es": "El mensajero aceptó su pedido",
    "zh-Hans": "配送员已接受您的订单"
  },
  "A courier accepted your delivery. Open the order for delivery details.": {
    "fr": "Un livreur a accepté votre livraison. Ouvrez la commande pour voir les détails.",
    "ht": "Yon livrè aksepte livrezon ou. Ouvri kòmand lan pou wè detay livrezon yo.",
    "es": "Un repartidor aceptó tu entrega. Abre el pedido para ver los detalles.",
    "zh-Hans": "配送员已接受你的配送任务。请打开订单查看配送详情。"
  },
  "Courier declined the offer": {
    "fr": "Le livreur a refusé la proposition",
    "ht": "Livrè a refize òf la",
    "es": "El mensajero rechazó la oferta",
    "zh-Hans": "配送员已拒绝配送邀请"
  },
  "The courier declined the delivery offer. Open the order to review delivery options.": {
    "fr": "Le livreur a refusé la proposition de livraison. Ouvrez la commande pour consulter les options de livraison.",
    "ht": "Livrè a refize pwopozisyon livrezon an. Ouvri kòmand lan pou wè opsyon livrezon yo.",
    "es": "El repartidor rechazó la oferta de entrega. Abre el pedido para consultar las opciones de entrega.",
    "zh-Hans": "配送员拒绝了配送邀请。请打开订单查看配送选项。"
  },
  "Courier offer expired": {
    "fr": "Proposition de livraison expirée",
    "ht": "Òf livrezon an ekspire",
    "es": "La oferta de entrega caducó",
    "zh-Hans": "配送邀请已过期"
  },
  "The courier's delivery offer expired. Open the order to review delivery options.": {
    "fr": "La proposition de livraison au livreur a expiré. Ouvrez la commande pour consulter les options de livraison.",
    "ht": "Pwopozisyon livrezon livrè a ekspire. Ouvri kòmand lan pou wè opsyon livrezon yo.",
    "es": "La oferta de entrega al repartidor caducó. Abre el pedido para consultar las opciones de entrega.",
    "zh-Hans": "配送邀请已过期。请打开订单查看配送选项。"
  },
  "Goodies order placed": {
    "fr": "Commande Goodies passée",
    "ht": "Kòmand Goodies pase",
    "es": "Pedido de Goodies realizado",
    "zh-Hans": "Goodies 已下订单"
  },
  "Your order was sent to the store. Open the order to follow its status.": {
    "fr": "Votre commande a été envoyée à la boutique. Ouvrez-la pour suivre son statut.",
    "ht": "Kòmand ou voye bay boutik la. Ouvri kòmand lan pou swiv estati li.",
    "es": "Tu pedido se envió a la tienda. Ábrelo para seguir su estado.",
    "zh-Hans": "你的订单已发送给商家。请打开订单查看状态。"
  },
  "Goodies order scheduled": {
    "fr": "Commande Goodies programmée",
    "ht": "Kòmand Goodies pwograme",
    "es": "Pedido de Goodies programado",
    "zh-Hans": "Goodies 订单已排定"
  },
  "Your order is scheduled. Open the order to check its scheduled time.": {
    "fr": "Votre commande est programmée. Ouvrez-la pour vérifier l’heure prévue.",
    "ht": "Kòmand ou pwograme. Ouvri kòmand lan pou verifye lè li pwograme a.",
    "es": "Tu pedido está programado. Ábrelo para comprobar la hora prevista.",
    "zh-Hans": "你的订单已预约。请打开订单查看预约时间。"
  },
  "Goodies order expired": {
    "fr": "Commande Goodies expirée",
    "ht": "Kòmand Goodies ekspire",
    "es": "El pedido Goodies expiró",
    "zh-Hans": "Goodies 订单已过期"
  },
  "The store did not respond in time. Open the order to check cancellation and payment details.": {
    "fr": "La boutique n’a pas répondu à temps. Ouvrez la commande pour consulter les informations d’annulation et de paiement.",
    "ht": "Boutik la pa reponn alè. Ouvri kòmand lan pou verifye detay anilasyon ak peman.",
    "es": "La tienda no respondió a tiempo. Abre el pedido para consultar los detalles de cancelación y pago.",
    "zh-Hans": "商家未及时回复。请打开订单查看取消和付款详情。"
  },
  "Store declined your Goodies order": {
    "fr": "Le magasin a refusé votre commande Goodies",
    "ht": "Boutik la refize kòmand Goodies ou",
    "es": "La tienda rechazó su pedido Goodies",
    "zh-Hans": "商店拒绝了您的 Goodies 订单"
  },
  "The store declined your order. Open the order for the reason and payment details.": {
    "fr": "La boutique a refusé votre commande. Ouvrez-la pour voir le motif et les informations de paiement.",
    "ht": "Boutik la refize kòmand ou. Ouvri kòmand lan pou wè rezon an ak detay peman.",
    "es": "La tienda rechazó tu pedido. Ábrelo para ver el motivo y los detalles del pago.",
    "zh-Hans": "商家拒绝了你的订单。请打开订单查看原因和付款详情。"
  },
  "Restaurant cancelled your Goodies order": {
    "fr": "Le restaurant a annulé votre commande Goodies",
    "ht": "Restoran an anile kòmand Goodies ou",
    "es": "El restaurante canceló su pedido Goodies",
    "zh-Hans": "餐厅取消了您的 Goodies 订单"
  },
  "The restaurant cancelled your order. Open the order for the reason and refund details.": {
    "fr": "Le restaurant a annulé votre commande. Ouvrez-la pour voir le motif et les informations de remboursement.",
    "ht": "Restoran an anile kòmand ou. Ouvri kòmand lan pou wè rezon an ak detay ranbousman.",
    "es": "El restaurante canceló tu pedido. Ábrelo para ver el motivo y los detalles del reembolso.",
    "zh-Hans": "餐厅取消了你的订单。请打开订单查看原因和退款详情。"
  },
  "Goodies card verification expired": {
    "fr": "La vérification de la carte Goodies a expiré",
    "ht": "Verifikasyon kat Goodies la ekspire",
    "es": "Goodies verificación de tarjeta caducada",
    "zh-Hans": "Goodies 卡验证已过期"
  },
  "Card verification expired. Open the order to check its payment status before trying again.": {
    "fr": "La vérification de la carte a expiré. Ouvrez la commande pour vérifier le statut du paiement avant de réessayer.",
    "ht": "Verifikasyon kat la ekspire. Ouvri kòmand lan pou verifye estati peman li anvan ou eseye ankò.",
    "es": "La verificación de la tarjeta caducó. Abre el pedido para comprobar el estado del pago antes de reintentar.",
    "zh-Hans": "银行卡验证已过期。重试前请打开订单检查付款状态。"
  },
  "Goodies payment failed": {
    "fr": "Échec du paiement Goodies",
    "ht": "Peman Goodies echwe",
    "es": "Error en el pago Goodies",
    "zh-Hans": "Goodies 支付失败"
  },
  "The order payment failed. Check the payment status before trying again.": {
    "fr": "Le paiement de la commande a échoué. Vérifiez le statut du paiement avant de réessayer.",
    "ht": "Peman kòmand lan echwe. Verifye estati peman an anvan ou eseye ankò.",
    "es": "El pago del pedido falló. Comprueba el estado del pago antes de volver a intentarlo.",
    "zh-Hans": "订单付款失败。请检查付款状态后再重试。"
  },
  "New Goodies order": {
    "fr": "Nouvelle commande Goodies",
    "ht": "Nouvo kòmand Goodies",
    "es": "Nuevo pedido Goodies",
    "zh-Hans": "新Goodies订单"
  },
  "You have a new Goodies order. Open the order to accept or decline it within the response window.": {
    "fr": "Vous avez une nouvelle commande Goodies. Ouvrez-la pour l’accepter ou la refuser avant la fin du délai de réponse.",
    "ht": "Ou gen yon nouvo kòmand Goodies. Ouvri kòmand lan pou aksepte oswa refize li anvan delè repons lan fini.",
    "es": "Tienes un nuevo pedido de Goodies. Ábrelo para aceptarlo o rechazarlo dentro del plazo de respuesta.",
    "zh-Hans": "你有新的 Goodies 订单。请在回复期限内打开订单接单或拒单。"
  },
  "Scheduled Goodies order is due": {
    "fr": "L’heure de la commande Goodies programmée est arrivée",
    "ht": "Lè kòmand Goodies pwograme a rive",
    "es": "Es la hora del pedido programado de Goodies",
    "zh-Hans": "Goodies 预约订单已到处理时间"
  },
  "A scheduled Goodies order is due. Open the order to review the next action.": {
    "fr": "L’heure d’une commande Goodies programmée est arrivée. Ouvrez-la pour voir la prochaine action.",
    "ht": "Lè yon kòmand Goodies pwograme rive. Ouvri kòmand lan pou wè pwochen aksyon an.",
    "es": "Es la hora de un pedido programado de Goodies. Ábrelo para revisar la siguiente acción.",
    "zh-Hans": "Goodies 预约订单已到处理时间。请打开订单查看下一步操作。"
  },
  "Delivery reported": {
    "fr": "Livraison signalée",
    "ht": "Livrezon rapòte",
    "es": "Entrega reportada",
    "zh-Hans": "已报告交货"
  },
  "A delivery problem was reported. Open the order to review its details and status.": {
    "fr": "Un problème de livraison a été signalé. Ouvrez la commande pour consulter les détails et le statut.",
    "ht": "Yo rapòte yon pwoblèm livrezon. Ouvri kòmand lan pou wè detay ak estati li.",
    "es": "Se informó de un problema de entrega. Abre el pedido para consultar los detalles y el estado.",
    "zh-Hans": "有人报告了配送问题。请打开订单查看详情和状态。"
  },
  "Courier offer sent": {
    "fr": "Proposition de livraison envoyée",
    "ht": "Òf livrezon an voye",
    "es": "Oferta de entrega enviada",
    "zh-Hans": "配送邀请已发送"
  },
  "A delivery offer was sent for your order. Open the order to check courier acceptance.": {
    "fr": "Une proposition de livraison a été envoyée pour votre commande. Ouvrez-la pour vérifier si un livreur a accepté.",
    "ht": "Yo voye yon pwopozisyon livrezon pou kòmand ou. Ouvri kòmand lan pou verifye si yon livrè aksepte.",
    "es": "Se envió una oferta de entrega para tu pedido. Ábrelo para comprobar si un repartidor la aceptó.",
    "zh-Hans": "你的订单配送邀请已发送。请打开订单查看配送员是否接受。"
  },
  "Goodies product review": {
    "fr": "Modération du produit Goodies",
    "ht": "Revizyon pwodwi Goodies",
    "es": "Revisión de producto de Goodies",
    "zh-Hans": "Goodies 商品审核"
  },
  "Your product moderation status changed. Open your products to review the decision and any reason provided.": {
    "fr": "Le statut de modération de votre produit a changé. Ouvrez vos produits pour consulter la décision et le motif éventuel.",
    "ht": "Estati revizyon pwodwi ou a chanje. Ouvri pwodwi ou yo pou wè desizyon an ak rezon yo bay la, si genyen.",
    "es": "Cambió el estado de moderación de tu producto. Abre tus productos para ver la decisión y el motivo, si se ha indicado.",
    "zh-Hans": "你的商品审核状态已更新。请打开商品列表查看决定和相关原因。"
  },
  "Goodies product awaiting review": {
    "fr": "Produit Goodies en attente d'examen",
    "ht": "Pwodwi Goodies ap tann revizyon",
    "es": "Producto Goodies en espera de revisión",
    "zh-Hans": "Goodies 产品等待审核"
  },
  "A Goodies product is awaiting moderation. Open product review to inspect the submission.": {
    "fr": "Un produit Goodies attend une modération. Ouvrez la modération des produits pour examiner la soumission.",
    "ht": "Yon pwodwi Goodies ap tann revizyon. Ouvri revizyon pwodwi pou egzamine sa yo soumèt la.",
    "es": "Un producto de Goodies espera moderación. Abre la revisión de productos para examinarlo.",
    "zh-Hans": "有 Goodies 商品等待审核。请打开商品审核查看提交内容。"
  },
  "Goodies settlement update": {
    "fr": "Mise à jour du règlement Goodies",
    "ht": "Mizajou règleman Goodies",
    "es": "Actualización de liquidación de Goodies",
    "zh-Hans": "Goodies 结算更新"
  },
  "Your Goodies payout request was recorded. Open payouts to check its status.": {
    "fr": "Votre demande de versement Goodies a été enregistrée. Ouvrez les versements pour consulter son statut.",
    "ht": "Demann retrè Goodies ou a anrejistre. Ouvri retrè yo pou verifye estati li.",
    "es": "Se registró tu solicitud de retiro de Goodies. Abre los retiros para consultar su estado.",
    "zh-Hans": "你的 Goodies 提现申请已记录。请打开提现页面查看状态。"
  },
  "Your Goodies settlement details were updated. Open payouts to review them.": {
    "fr": "Vos informations de règlement Goodies ont été mises à jour. Ouvrez les versements pour les consulter.",
    "ht": "Detay règleman Goodies ou yo mete ajou. Ouvri retrè yo pou verifye yo.",
    "es": "Se actualizaron tus datos de liquidación de Goodies. Abre los retiros para revisarlos.",
    "zh-Hans": "你的 Goodies 结算信息已更新。请打开提现页面查看。"
  },
  "Your Goodies payout is completed.": {
    "fr": "Votre versement Goodies est terminé.",
    "ht": "Retrè Goodies ou a fini.",
    "es": "Tu retiro de Goodies se completó.",
    "zh-Hans": "你的 Goodies 提现已完成。"
  },
  "Your Goodies payout could not be completed. Open payouts to review it.": {
    "fr": "Votre versement Goodies n’a pas pu être effectué. Ouvrez les versements pour le consulter.",
    "ht": "Retrè Goodies ou a pa t kapab fèt. Ouvri retrè yo pou verifye li.",
    "es": "No se pudo completar tu retiro de Goodies. Abre los retiros para revisarlo.",
    "zh-Hans": "你的 Goodies 提现未能完成。请打开提现页面查看。"
  },
  "Your Goodies cash-order commission payment is completed.": {
    "fr": "Le paiement de votre commission Goodies sur les commandes en espèces est terminé.",
    "ht": "Peman komisyon kòmand Goodies kach ou a fini.",
    "es": "Se completó tu pago de comisión de pedidos de Goodies en efectivo.",
    "zh-Hans": "你的 Goodies 现金订单佣金已支付完成。"
  },
  "Courier cash remittance was confirmed. Open payouts to review your balance.": {
    "fr": "Le reversement des espèces du livreur a été confirmé. Ouvrez les versements pour consulter votre solde.",
    "ht": "Remiz lajan kach livrè a konfime. Ouvri retrè yo pou verifye balans ou.",
    "es": "Se confirmó la entrega del efectivo del repartidor. Abre los retiros para consultar tu saldo.",
    "zh-Hans": "配送员的现金上缴已确认。请打开提现页面查看余额。"
  },
  "Your weekly Goodies commission settlement is due. Open payouts to review the amount.": {
    "fr": "Votre règlement hebdomadaire de commission Goodies est arrivé à échéance. Ouvrez les versements pour consulter le montant.",
    "ht": "Lè pou regle komisyon Goodies ou pou semèn nan rive. Ouvri retrè yo pou verifye montan an.",
    "es": "Tu liquidación semanal de comisión de Goodies ha vencido. Abre los retiros para consultar el importe.",
    "zh-Hans": "你的 Goodies 每周佣金结算已到期。请打开提现页面查看金额。"
  },
  "Your weekly Goodies commission settlement is due within 24 hours.": {
    "fr": "Votre règlement hebdomadaire de commission Goodies arrive à échéance dans les prochaines 24 heures.",
    "ht": "Règleman komisyon Goodies ou pou semèn nan dwe fèt nan 24 èdtan.",
    "es": "Tu liquidación semanal de comisión de Goodies vence dentro de 24 horas.",
    "zh-Hans": "你的 Goodies 每周佣金结算将在24小时内到期。"
  },
  "Goodies update": {
    "fr": "Mise à jour Goodies",
    "ht": "Mizajou Goodies",
    "es": "Actualización de Goodies",
    "zh-Hans": "Goodies 更新"
  },
  "Open Wantiss to see your update.": {
    "fr": "Ouvrez Wantiss pour consulter votre mise à jour.",
    "ht": "Ouvri Wantiss pou wè mizajou ou a.",
    "es": "Abre Wantiss para ver tu actualización.",
    "zh-Hans": "打开 Wantiss 查看更新。"
  },
  "This update could not be opened. Please try again from your notifications.": {
    "fr": "Impossible d’ouvrir cette mise à jour. Réessayez depuis vos notifications.",
    "ht": "Mizajou sa a pa t kapab ouvri. Tanpri eseye ankò nan notifikasyon ou yo.",
    "es": "No se pudo abrir esta actualización. Vuelve a intentarlo desde tus notificaciones.",
    "zh-Hans": "无法打开此更新。请从通知中重试。"
  },
  "Notifications": {
    "fr": "Notifications",
    "ht": "Notifikasyon",
    "es": "Notificaciones",
    "zh-Hans": "通知"
  },
  "Read all": {
    "fr": "Tout marquer comme lu",
    "ht": "Make tout kòm li",
    "es": "Marcar todo como leído",
    "zh-Hans": "全部标为已读"
  },
  "Mark all read": {
    "fr": "Tout marquer comme lu",
    "ht": "Make tout kòm li",
    "es": "Marcar todo como leído",
    "zh-Hans": "全部标为已读"
  },
  "Unread": {
    "fr": "Non lu",
    "ht": "Poko li",
    "es": "Sin leer",
    "zh-Hans": "未读"
  },
  "Loading your notifications…": {
    "fr": "Chargement de vos notifications…",
    "ht": "N ap chaje notifikasyon ou yo…",
    "es": "Cargando tus notificaciones…",
    "zh-Hans": "正在加载通知…"
  },
  "Try again": {
    "fr": "Réessayer",
    "ht": "Eseye ankò",
    "es": "Volver a intentar",
    "zh-Hans": "重试"
  },
  "Nothing new yet": {
    "fr": "Rien de nouveau pour le moment",
    "ht": "Pa gen anyen nouvo pou kounye a",
    "es": "Aún no hay novedades",
    "zh-Hans": "暂无新消息"
  },
  "Updates from your Wantiss features will appear here.": {
    "fr": "Les nouveautés de vos services Wantiss apparaîtront ici.",
    "ht": "W ap wè mizajou sèvis Wantiss ou yo isit la.",
    "es": "Aquí verás las novedades de tus servicios de Wantiss.",
    "zh-Hans": "你的 Wantiss 服务动态将显示在这里。"
  },
  "Wantiss update": {
    "fr": "Actualité Wantiss",
    "ht": "Nouvèl Wantiss",
    "es": "Novedad de Wantiss",
    "zh-Hans": "Wantiss 动态"
  },
  "Wantiss member": {
    "fr": "Un membre Wantiss",
    "ht": "Yon manm Wantiss",
    "es": "Un miembro de Wantiss",
    "zh-Hans": "一位 Wantiss 会员"
  },
  "Sign in to view your notifications.": {
    "fr": "Connectez-vous pour voir vos notifications.",
    "ht": "Konekte pou wè notifikasyon ou yo.",
    "es": "Inicia sesión para ver tus notificaciones.",
    "zh-Hans": "请登录查看通知。"
  },
  "Could not load notifications.": {
    "fr": "Impossible de charger les notifications.",
    "ht": "Nou pa t ka chaje notifikasyon yo.",
    "es": "No se pudieron cargar las notificaciones.",
    "zh-Hans": "无法加载通知。"
  },
  "Could not mark notifications as read.": {
    "fr": "Impossible de marquer les notifications comme lues.",
    "ht": "Nou pa t ka make notifikasyon yo kòm li.",
    "es": "No se pudieron marcar las notificaciones como leídas.",
    "zh-Hans": "无法将通知标为已读。"
  },
  "New friend request": {
    "fr": "Nouvelle demande d’amitié",
    "ht": "Nouvo demann zanmitay",
    "es": "Nueva solicitud de amistad",
    "zh-Hans": "新的好友请求"
  },
  "Friend request accepted": {
    "fr": "Demande d’amitié acceptée",
    "ht": "Demann zanmitay aksepte",
    "es": "Solicitud de amistad aceptada",
    "zh-Hans": "好友请求已接受"
  },
  "{name} sent you a friend request.": {
    "fr": "{name} vous a envoyé une demande d’amitié.",
    "ht": "{name} voye yon demann zanmitay pou ou.",
    "es": "{name} te envió una solicitud de amistad.",
    "zh-Hans": "{name} 向你发送了好友请求。"
  },
  "{name} accepted your friend request.": {
    "fr": "{name} a accepté votre demande d’amitié.",
    "ht": "{name} aksepte demann zanmitay ou a.",
    "es": "{name} aceptó tu solicitud de amistad.",
    "zh-Hans": "{name} 接受了你的好友请求。"
  },
  "New message from {name}": {
    "fr": "Nouveau message de {name}",
    "ht": "Nouvo mesaj nan men {name}",
    "es": "Nuevo mensaje de {name}",
    "zh-Hans": "来自 {name} 的新消息"
  },
  "No notifications": {
    "fr": "Aucune notification",
    "ht": "Pa gen notifikasyon",
    "es": "Sin notificaciones",
    "zh-Hans": "暂无通知"
  },
  "Booking updates and offers show up here.": {
    "fr": "Les actualités de vos réservations et les offres apparaissent ici.",
    "ht": "W ap wè mizajou rezèvasyon ak òf yo isit la.",
    "es": "Aquí verás las novedades de tus reservas y las ofertas.",
    "zh-Hans": "预订动态和优惠将显示在这里。"
  },
  "You are all caught up": {
    "fr": "Vous êtes à jour",
    "ht": "Ou fin wè tout bagay",
    "es": "Ya estás al día",
    "zh-Hans": "已查看全部通知"
  },
  "Updates about your stays will appear here.": {
    "fr": "Les nouvelles de vos séjours apparaîtront ici.",
    "ht": "W ap wè mizajou sou sejou ou yo isit la.",
    "es": "Aquí verás las novedades de tus estancias.",
    "zh-Hans": "住宿动态将显示在这里。"
  },
  "Price dropped": {
    "fr": "Baisse de prix",
    "ht": "Pri a bese",
    "es": "Bajó el precio",
    "zh-Hans": "商品降价"
  },
  "Back in stock": {
    "fr": "De retour en stock",
    "ht": "Disponib ankò",
    "es": "De nuevo en stock",
    "zh-Hans": "已补货"
  },
  "New promotion": {
    "fr": "Nouvelle promotion",
    "ht": "Nouvo pwomosyon",
    "es": "Nueva promoción",
    "zh-Hans": "新优惠"
  },
  "Goodies card refund completed": {
    "fr": "Remboursement sur carte Goodies effectué",
    "ht": "Ranbousman sou kat Goodies fini",
    "es": "Reembolso a tarjeta de Goodies procesado",
    "zh-Hans": "Goodies 银行卡退款已处理"
  },
  "Your card refund for order {code} has been processed by your payment provider. Posting time depends on your bank.": {
    "fr": "Votre prestataire de paiement a traité le remboursement sur carte de la commande {code}. Le délai de crédit dépend de votre banque.",
    "ht": "Founisè peman ou an trete ranbousman sou kat pou kòmand {code}. Se bank ou ki detèmine kilè lajan an ap parèt.",
    "es": "Tu proveedor de pagos ha procesado el reembolso a la tarjeta del pedido {code}. El plazo depende de tu banco.",
    "zh-Hans": "支付服务商已处理订单 {code} 的银行卡退款。到账时间取决于你的银行。"
  },
  "Delivery offer expired": {
    "fr": "Offre de livraison expirée",
    "ht": "Òf livrezon an ekspire",
    "es": "Oferta de entrega vencida",
    "zh-Hans": "配送邀约已过期"
  },
  "Delivery offer reassigned": {
    "fr": "Offre de livraison réattribuée",
    "ht": "Yo bay yon lòt moun òf livrezon an",
    "es": "Oferta de entrega reasignada",
    "zh-Hans": "配送邀约已改派"
  },
  "The offer for order {code} expired because it was not accepted in time.": {
    "fr": "L’offre pour la commande {code} a expiré faute d’acceptation dans les délais.",
    "ht": "Òf pou kòmand {code} ekspire paske yo pa t aksepte l alè.",
    "es": "La oferta del pedido {code} venció porque no se aceptó a tiempo.",
    "zh-Hans": "订单 {code} 的配送邀约因未及时接受而过期。"
  },
  "The store has reassigned order {code} to another courier.": {
    "fr": "La boutique a réattribué la commande {code} à un autre livreur.",
    "ht": "Boutik la bay yon lòt livreur kòmand {code}.",
    "es": "La tienda reasignó el pedido {code} a otro repartidor.",
    "zh-Hans": "商店已将订单 {code} 改派给其他配送员。"
  },
  "Today": {
    "fr": "Aujourd’hui",
    "ht": "Jodi a",
    "es": "Hoy",
    "zh-Hans": "今天"
  },
  "Yesterday": {
    "fr": "Hier",
    "ht": "Yè",
    "es": "Ayer",
    "zh-Hans": "昨天"
  },
  "Earlier": {
    "fr": "Plus tôt",
    "ht": "Anvan sa",
    "es": "Anteriormente",
    "zh-Hans": "更早"
  },
  "Now": {
    "fr": "Maintenant",
    "ht": "Kounye a",
    "es": "Ahora",
    "zh-Hans": "刚刚"
  },
  "Back": {
    "fr": "Retour",
    "ht": "Retounen",
    "es": "Volver",
    "zh-Hans": "返回"
  },
  "From": {
    "fr": "De",
    "ht": "Moun ki voye l",
    "es": "De",
    "zh-Hans": "来自"
  },
  "Amount": {
    "fr": "Montant",
    "ht": "Montan",
    "es": "Importe",
    "zh-Hans": "金额"
  },
  "Requested": {
    "fr": "Date de demande",
    "ht": "Dat demann lan",
    "es": "Fecha de solicitud",
    "zh-Hans": "请求时间"
  },
  "Points": {
    "fr": "Points",
    "ht": "Pwen",
    "es": "Puntos",
    "zh-Hans": "积分"
  },
  "Feature": {
    "fr": "Service",
    "ht": "Sèvis",
    "es": "Servicio",
    "zh-Hans": "功能"
  },
  "Date": {
    "fr": "Date",
    "ht": "Dat",
    "es": "Fecha",
    "zh-Hans": "日期"
  },
  "Wantiss user": {
    "fr": "Utilisateur Wantiss",
    "ht": "Itilizatè Wantiss",
    "es": "Usuario de Wantiss",
    "zh-Hans": "Wantiss 用户"
  },
  "This money request is missing its request ID.": {
    "fr": "L’identifiant de cette demande d’argent est manquant.",
    "ht": "Demann lajan sa a pa gen idantifyan.",
    "es": "Falta el identificador de esta solicitud de dinero.",
    "zh-Hans": "这笔收款请求缺少编号。"
  },
  "This money request is no longer pending.": {
    "fr": "Cette demande d’argent n’est plus en attente.",
    "ht": "Demann lajan sa a pa annatant ankò.",
    "es": "Esta solicitud de dinero ya no está pendiente.",
    "zh-Hans": "这笔收款请求已不再待处理。"
  },
  "Money request declined.": {
    "fr": "Demande d’argent refusée.",
    "ht": "Demann lajan an refize.",
    "es": "Solicitud de dinero rechazada.",
    "zh-Hans": "已拒绝收款请求。"
  },
  "Unable to decline this money request.": {
    "fr": "Impossible de refuser cette demande d’argent.",
    "ht": "Nou pa t ka refize demann lajan sa a.",
    "es": "No se pudo rechazar esta solicitud de dinero.",
    "zh-Hans": "无法拒绝这笔收款请求。"
  },
  "{n}m ago": {
    "fr": "Il y a {n} min",
    "ht": "Sa gen {n} min",
    "es": "Hace {n} min",
    "zh-Hans": "{n}分钟前"
  },
  "{n}h ago": {
    "fr": "Il y a {n} h",
    "ht": "Sa gen {n} è",
    "es": "Hace {n} h",
    "zh-Hans": "{n}小时前"
  },
  "{n} pts": {
    "fr": "{n} pts",
    "ht": "{n} pwen",
    "es": "{n} pts",
    "zh-Hans": "{n} 积分"
  }
};

export function noticeText(locale: string, source: string, values: Record<string, string> = {}) {
  const copy = Object.prototype.hasOwnProperty.call(templates,source) ? templates[source]?.[locale] : undefined;
  return (copy || source).replace(/\{(name|code|n)\}/g, (token, key: string) => values[key] ?? token);
}

export function noticeDisplay(locale: string, kind: string | null | undefined, source: string, body = false) {
  if (body && source.startsWith('[wantiss-voice-v1]'))return ({fr:"Message vocal",ht:"Mesaj vwa",es:"Mensaje de voz","zh-Hans":"语音消息"} as Record<string,string>)[locale]||"Voice message";
  if (kind === 'store_message') {
    if (body || !source.startsWith('New message from ')) return source;
    return noticeText(locale, 'New message from {name}', {name: source.slice('New message from '.length)});
  }
  if (body && (kind === 'friend_request' || kind === 'friend_accepted')) {
    const suffix = kind === 'friend_request' ? ' sent you a friend request.' : ' accepted your friend request.';
    if (!source.endsWith(suffix)) return source;
    const sender = source.slice(0,-suffix.length);
    return noticeText(locale, '{name}' + suffix, {name: sender === 'Wantiss member' ? noticeText(locale,sender) : sender});
  }
  if (body && kind?.startsWith('general_')) return source;
  if (body && (kind === 'goodies_order' || kind === 'order')) {
    for (const template of orderTemplates) {
      const [before,after] = template.split('{code}');
      if (source.startsWith(before) && source.endsWith(after) && source.length > before.length + after.length) {
        return noticeText(locale,template,{code:source.slice(before.length,source.length-after.length)});
      }
    }
  }
  return noticeText(locale,source);
}
const orderTemplates = Object.keys(templates).filter(key => key.includes('{code}'));
